import type { Handler } from "aws-lambda";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  PutCommand,
  QueryCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";
import { getRequiredEnv } from "../runtime-config";

interface StreamSessionRecord {
  id: string;
  title: string;
  description?: string;
  endedAt?: string;
  postLiveProcessedAt?: string;
  resultsJson?: string;
}

const dynamo = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const STREAM_SESSION_STATUS_INDEX = "byStatus";

const YOUTUBE_HOSTS = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"]);

/**
 * ContentPost is publicly readable, so only success flags and plain https live URLs
 * are kept. Webhook messages may echo ingest endpoints or keys, and URLs with
 * credentials, fragments or query strings may carry secrets. The only query
 * parameter allowed is the YouTube video id (`v`) on YouTube hosts.
 */
function isPublicHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.hash) return false;
    const hasQuery = [...url.searchParams.keys()].length > 0;
    if (!hasQuery) return true;
    const onYoutube = YOUTUBE_HOSTS.has(url.hostname);
    return onYoutube && [...url.searchParams.keys()].every((key) => key === "v");
  } catch {
    return false;
  }
}

export function toPublicRawJson(resultsJson: string | undefined): string {
  if (!resultsJson) return "{}";
  let parsed: unknown;
  try {
    parsed = JSON.parse(resultsJson);
  } catch {
    return "{}";
  }
  if (!parsed || typeof parsed !== "object") return "{}";

  const publicResults: Record<string, { success?: boolean; liveUrl?: string }> = {};
  for (const [destinationId, value] of Object.entries(parsed as Record<string, unknown>)) {
    if (!value || typeof value !== "object") continue;
    const { success, liveUrl } = value as { success?: unknown; liveUrl?: unknown };
    const entry: { success?: boolean; liveUrl?: string } = {};
    if (typeof success === "boolean") entry.success = success;
    if (typeof liveUrl === "string" && isPublicHttpsUrl(liveUrl)) entry.liveUrl = liveUrl;
    publicResults[destinationId] = entry;
  }
  return JSON.stringify(publicResults);
}

async function listEndedSessions(tableName: string): Promise<StreamSessionRecord[]> {
  const items: StreamSessionRecord[] = [];
  let exclusiveStartKey: Record<string, unknown> | undefined;

  do {
    const result = await dynamo.send(
      new QueryCommand({
        TableName: tableName,
        IndexName: STREAM_SESSION_STATUS_INDEX,
        KeyConditionExpression: "#status = :ended",
        FilterExpression: "attribute_not_exists(postLiveProcessedAt)",
        ExpressionAttributeNames: {
          "#status": "status",
        },
        ExpressionAttributeValues: {
          ":ended": "ended",
        },
        ExclusiveStartKey: exclusiveStartKey,
      })
    );

    items.push(...((result.Items as StreamSessionRecord[] | undefined) ?? []));
    exclusiveStartKey = result.LastEvaluatedKey as Record<string, unknown> | undefined;
  } while (exclusiveStartKey);

  return items;
}

async function publishArchivePost(
  contentPostTableName: string,
  streamSession: StreamSessionRecord
): Promise<void> {
  const publishedAt = streamSession.endedAt ?? new Date().toISOString();

  await dynamo.send(
    new PutCommand({
      TableName: contentPostTableName,
      Item: {
        source: "livestream",
        externalId: streamSession.id,
        title: streamSession.title,
        url: `obs://session/${streamSession.id}`,
        publishedAt,
        description: streamSession.description ?? "Livestream completed",
        status: "published",
        rawJson: toPublicRawJson(streamSession.resultsJson),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        __typename: "ContentPost",
      },
      ConditionExpression: "attribute_not_exists(source)",
    })
  );
}

async function markAsProcessed(sessionTableName: string, sessionId: string): Promise<void> {
  const now = new Date().toISOString();

  await dynamo.send(
    new UpdateCommand({
      TableName: sessionTableName,
      Key: { id: sessionId },
      UpdateExpression: "SET postLiveProcessedAt = :now, updatedAt = :now",
      ExpressionAttributeValues: {
        ":now": now,
      },
    })
  );
}

export const handler: Handler = async () => {
  const streamSessionTableName = getRequiredEnv("STREAM_SESSION_TABLE_NAME");
  const contentPostTableName = getRequiredEnv("CONTENT_POST_TABLE_NAME");

  const sessions = await listEndedSessions(streamSessionTableName);

  for (const streamSession of sessions) {
    try {
      await publishArchivePost(contentPostTableName, streamSession);
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "name" in error &&
        error.name === "ConditionalCheckFailedException"
      ) {
        // Archive already exists
      } else {
        throw error;
      }
    }

    await markAsProcessed(streamSessionTableName, streamSession.id);
  }

  return {
    statusCode: 200,
    body: `Processed ${sessions.length} ended session(s).`,
  };
};
