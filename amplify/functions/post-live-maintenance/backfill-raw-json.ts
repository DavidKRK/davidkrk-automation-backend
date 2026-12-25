/**
 * One-off backfill: applies toPublicRawJson to existing livestream ContentPost rows.
 *
 * Dry run by default. Pass --apply to write.
 *   CONTENT_POST_TABLE_NAME=<table> npx tsx amplify/functions/post-live-maintenance/backfill-raw-json.ts
 *   CONTENT_POST_TABLE_NAME=<table> npx tsx amplify/functions/post-live-maintenance/backfill-raw-json.ts --apply
 */
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, ScanCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { toPublicRawJson } from "./handler";

const tableName = process.env.CONTENT_POST_TABLE_NAME;
if (!tableName) {
  throw new Error("CONTENT_POST_TABLE_NAME is required");
}
const apply = process.argv.includes("--apply");
const dynamo = DynamoDBDocumentClient.from(new DynamoDBClient({}));

async function main(): Promise<void> {
  let exclusiveStartKey: Record<string, unknown> | undefined;
  let scanned = 0;
  let changed = 0;

  do {
    const page = await dynamo.send(
      new ScanCommand({
        TableName: tableName,
        FilterExpression: "#source = :livestream",
        ExpressionAttributeNames: { "#source": "source" },
        ExpressionAttributeValues: { ":livestream": "livestream" },
        ExclusiveStartKey: exclusiveStartKey,
      })
    );

    for (const item of page.Items ?? []) {
      scanned += 1;
      const current = typeof item.rawJson === "string" ? item.rawJson : "{}";
      const next = toPublicRawJson(current);
      if (next === current) continue;
      changed += 1;
      console.log(`${apply ? "updating" : "would update"} ${item.source}/${item.externalId}`);
      if (apply) {
        await dynamo.send(
          new UpdateCommand({
            TableName: tableName,
            Key: { source: item.source, externalId: item.externalId },
            UpdateExpression: "SET rawJson = :rawJson, updatedAt = :now",
            ConditionExpression: "rawJson = :previous",
            ExpressionAttributeValues: {
              ":rawJson": next,
              ":previous": current,
              ":now": new Date().toISOString(),
            },
          })
        );
      }
    }

    exclusiveStartKey = page.LastEvaluatedKey as Record<string, unknown> | undefined;
  } while (exclusiveStartKey);

  console.log(`scanned=${scanned} changed=${changed} mode=${apply ? "apply" : "dry-run"}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
