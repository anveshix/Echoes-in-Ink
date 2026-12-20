import assert from "node:assert/strict";
import test from "node:test";
import {
  buildIdempotencyScope,
  computeRequestFingerprint,
  IdempotencyStore,
  isValidIdempotencyKey,
  normalizeIdempotencyKey,
} from "../server/lib/idempotency.ts";
import { normalizeManagedAgentStorybook } from "../server/lib/jsonExtractor.ts";
import { createIdempotencyKey } from "../src/services/clientSession.ts";

test("isValidIdempotencyKey and normalizeIdempotencyKey enforce strict format", () => {
  assert.equal(isValidIdempotencyKey("req_1234-abcd.ef"), true);
  assert.equal(isValidIdempotencyKey("short"), false);
  assert.equal(isValidIdempotencyKey("bad key with spaces"), false);
  assert.equal(isValidIdempotencyKey("bad/key/../traversal"), false);
  assert.equal(isValidIdempotencyKey("a".repeat(129)), false);
  assert.equal(normalizeIdempotencyKey(["valid-key-1234", "other"]), "valid-key-1234");
  assert.equal(normalizeIdempotencyKey("  valid-key-1234  "), "valid-key-1234");
  assert.equal(normalizeIdempotencyKey(undefined), null);
});

test("createIdempotencyKey always produces server-valid keys", () => {
  const keyA = createIdempotencyKey("exp-epub");
  const keyB = createIdempotencyKey("exp-epub");
  assert.equal(isValidIdempotencyKey(keyA), true);
  assert.equal(isValidIdempotencyKey(keyB), true);
  assert.notEqual(keyA, keyB);
  assert.equal(isValidIdempotencyKey(createIdempotencyKey("bad prefix!@#")), true);
});

test("computeRequestFingerprint is order-independent and skips prototype keys", () => {
  const fp1 = computeRequestFingerprint({ a: 1, b: { y: 2, x: 3 } });
  const fp2 = computeRequestFingerprint({ b: { x: 3, y: 2 }, a: 1 });
  assert.equal(fp1, fp2);

  const fpDiff = computeRequestFingerprint({ a: 2, b: { x: 3, y: 2 } });
  assert.notEqual(fp1, fpDiff);

  const polluted = JSON.parse('{"a":1,"__proto__":{"admin":true},"constructor":"bad"}');
  const fpClean = computeRequestFingerprint({ a: 1 });
  assert.equal(computeRequestFingerprint(polluted), fpClean);
});

test("IdempotencyStore handles in-flight, replay, conflict, 5xx release, TTL, and LRU cap", () => {
  const store = new IdempotencyStore({ maxEntries: 2, ttlMs: 1000, maxBodyBytes: 4096 });
  const scope1 = buildIdempotencyScope("/api/storybook/tts", "clientA", "key-0001");
  const fp1 = computeRequestFingerprint({ text: "hello" });
  const fp2 = computeRequestFingerprint({ text: "different" });

  // New -> in_flight -> replay
  assert.equal(store.begin(scope1, fp1, 100).kind, "new");
  assert.equal(store.begin(scope1, fp1, 110).kind, "in_flight");
  assert.equal(store.begin(scope1, fp2, 120).kind, "conflict");
  assert.equal(store.complete(scope1, fp1, 200, { ok: true }, 150), true);

  const replay = store.begin(scope1, fp1, 200);
  assert.equal(replay.kind, "replay");
  assert.equal(replay.record?.status, 200);
  assert.deepEqual(replay.record?.body, { ok: true });

  // Reusing same key with different payload after completion returns conflict
  assert.equal(store.begin(scope1, fp2, 210).kind, "conflict");

  // 5xx responses are not cached so retries can succeed
  const scope2 = buildIdempotencyScope("/api/storybook/tts", "clientA", "key-0002");
  assert.equal(store.begin(scope2, fp1, 220).kind, "new");
  assert.equal(store.complete(scope2, fp1, 500, { error: "boom" }, 230), false);
  assert.equal(store.begin(scope2, fp1, 240).kind, "new");
  store.release(scope2, fp1);
  assert.equal(store.begin(scope2, fp1, 250).kind, "new");

  // LRU eviction keeps size bounded at maxEntries (2)
  const scope3 = buildIdempotencyScope("/api/storybook/tts", "clientA", "key-0003");
  assert.equal(store.begin(scope3, fp1, 260).kind, "new");
  assert.equal(store.size, 2);

  // TTL expiry cleans up completed entries
  assert.equal(store.complete(scope3, fp1, 200, { ok: 3 }, 300), true);
  assert.equal(store.begin(scope3, fp1, 2000).kind, "new");
});

test("normalizeManagedAgentStorybook sanitizes palette hex values and bounds page count", () => {
  const manyPages = Array.from({ length: 20 }, (_, i) => ({
    pageNumber: i + 1,
    chapterTitle: `Ch ${i + 1}`,
    narrativeText: `Line ${i + 1}`,
  }));
  const book = normalizeManagedAgentStorybook({
    title: "Test Book",
    palette: {
      paper: "#FFFFFF",
      ink: "javascript:alert(1)",
      accent: "#2B4C7E",
      injected: "#123456",
    },
    pages: manyPages,
  });

  assert.equal(book.palette.paper, "#FFFFFF");
  assert.equal(book.palette.accent, "#2B4C7E");
  assert.equal(book.palette.ink, "#1E1B18");
  assert.equal("injected" in book.palette, false);
  assert.equal(book.pages.length, 12);
});
