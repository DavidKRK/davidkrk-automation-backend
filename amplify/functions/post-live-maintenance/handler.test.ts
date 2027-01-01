import { expect, test } from "vitest";
import { toPublicRawJson } from "./handler";

test("toPublicRawJson drops webhook messages and non-https live URLs", () => {
  const raw = JSON.stringify({
    youtube: { success: true, message: "rtmp://ingest.example/key=secret", liveUrl: "https://youtube.com/watch?v=abcDEF123_-" },
    custom: { success: false, message: "stream key abc", liveUrl: "rtmp://ingest.example/live" },
  });

  expect(JSON.parse(toPublicRawJson(raw))).toEqual({
    youtube: { success: true, liveUrl: "https://youtube.com/watch?v=abcDEF123_-" },
    custom: { success: false },
  });
});

test("toPublicRawJson keeps public YouTube video URLs only", () => {
  const raw = JSON.stringify({
    ok: { success: true, liveUrl: "https://youtube.com/watch?v=abcDEF123_-" },
    withCreds: { liveUrl: "https://user:KEY@host.example/live" },
  });

  expect(JSON.parse(toPublicRawJson(raw))).toEqual({
    ok: { success: true, liveUrl: "https://youtube.com/watch?v=abcDEF123_-" },
    withCreds: {},
  });
});

test("toPublicRawJson drops URLs carrying query or fragment secrets", () => {
  const raw = JSON.stringify({
    custom: { success: true, liveUrl: "https://host.example/live?stream_key=abc" },
    fragment: { success: true, liveUrl: "https://host.example/live#token=abc" },
    ytExtra: { success: true, liveUrl: "https://youtube.com/watch?v=abcDEF123_-&token=xyz" },
  });

  expect(JSON.parse(toPublicRawJson(raw))).toEqual({
    custom: { success: true },
    fragment: { success: true },
    ytExtra: { success: true },
  });
});

test("toPublicRawJson rejects duplicate video IDs and untrusted URL forms", () => {
  const raw = JSON.stringify({
    duplicate: { success: true, liveUrl: "https://youtube.com/watch?v=abcDEF123_-&v=secret" },
    duplicateValid: { liveUrl: "https://youtube.com/watch?v=abcDEF123_-&v=abcDEF123_-" },
    encodedDuplicate: { liveUrl: "https://youtube.com/watch?v=abcDEF123_-%26v%3Dsecret" },
    pathSecret: { liveUrl: "https://ingest.example/live/stream-key" },
    youtubePathSecret: { liveUrl: "https://youtube.com/live/abcDEF123_-/secret" },
    fakeHost: { liveUrl: "https://youtube.com.example/watch?v=abcDEF123_-" },
    youtubeCreds: { liveUrl: ["https://user", "youtube.com/watch?v=abcDEF123_-"].join("@") },
    wrongPath: { liveUrl: "https://youtube.com/other?v=abcDEF123_-" },
    invalidId: { liveUrl: "https://youtube.com/watch?v=secret" },
    emptyId: { liveUrl: "https://youtube.com/watch?v=" },
    trailingNewline: { liveUrl: "https://youtube.com/watch?v=abcDEF123_-\n" },
  });

  expect(JSON.parse(toPublicRawJson(raw))).toEqual({
    duplicate: { success: true },
    duplicateValid: {},
    encodedDuplicate: {},
    pathSecret: {},
    youtubePathSecret: {},
    fakeHost: {},
    youtubeCreds: {},
    wrongPath: {},
    invalidId: {},
    emptyId: {},
    trailingNewline: {},
  });
});

test("toPublicRawJson accepts supported YouTube video URL forms", () => {
  const urls = [
    "https://www.youtube.com/watch?v=abcDEF123_-",
    "https://m.youtube.com/watch?v=abcDEF123_-",
    "https://youtube.com/live/abcDEF123_-",
    "https://www.youtube.com/shorts/abcDEF123_-",
    "https://youtu.be/abcDEF123_-",
  ];

  for (const liveUrl of urls) {
    expect(JSON.parse(toPublicRawJson(JSON.stringify({ youtube: { liveUrl } })))).toEqual({
      youtube: { liveUrl },
    });
  }
});

test("toPublicRawJson returns an empty object for missing or invalid input", () => {
  expect(toPublicRawJson(undefined)).toBe("{}");
  expect(toPublicRawJson("not json")).toBe("{}");
});
