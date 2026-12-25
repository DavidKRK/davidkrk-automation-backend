import { expect, test } from "vitest";
import { toPublicRawJson } from "./handler";

test("toPublicRawJson drops webhook messages and non-https live URLs", () => {
  const raw = JSON.stringify({
    youtube: { success: true, message: "rtmp://ingest.example/key=secret", liveUrl: "https://youtube.com/watch?v=abc" },
    custom: { success: false, message: "stream key abc", liveUrl: "rtmp://ingest.example/live" },
  });

  expect(JSON.parse(toPublicRawJson(raw))).toEqual({
    youtube: { success: true, liveUrl: "https://youtube.com/watch?v=abc" },
    custom: { success: false },
  });
});

test("toPublicRawJson keeps plain https live URLs only", () => {
  const raw = JSON.stringify({
    ok: { success: true, liveUrl: "https://youtube.com/watch?v=abc" },
    withCreds: { liveUrl: "https://user:KEY@host.example/live" },
  });

  expect(JSON.parse(toPublicRawJson(raw))).toEqual({
    ok: { success: true, liveUrl: "https://youtube.com/watch?v=abc" },
    withCreds: {},
  });
});

test("toPublicRawJson returns an empty object for missing or invalid input", () => {
  expect(toPublicRawJson(undefined)).toBe("{}");
  expect(toPublicRawJson("not json")).toBe("{}");
});
