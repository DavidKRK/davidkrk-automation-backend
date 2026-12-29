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

test("toPublicRawJson drops URLs carrying query or fragment secrets", () => {
  const raw = JSON.stringify({
    custom: { success: true, liveUrl: "https://host.example/live?stream_key=abc" },
    fragment: { success: true, liveUrl: "https://host.example/live#token=abc" },
    ytExtra: { success: true, liveUrl: "https://youtube.com/watch?v=abc&token=xyz" },
  });

  expect(JSON.parse(toPublicRawJson(raw))).toEqual({
    custom: { success: true },
    fragment: { success: true },
    ytExtra: { success: true },
  });
});

test("toPublicRawJson returns an empty object for missing or invalid input", () => {
  expect(toPublicRawJson(undefined)).toBe("{}");
  expect(toPublicRawJson("not json")).toBe("{}");
});
