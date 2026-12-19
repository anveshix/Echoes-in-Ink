import test from "node:test";
import assert from "node:assert/strict";
import {
  FLIP_DURATION_MS,
  getFlipCornerLabel,
  getFlipTargets,
  getPageStackWeights,
  resolveFlipDirection,
  shouldStartFlip,
} from "../src/utils/flipbook";

test("getFlipTargets calculates valid previous and next folio indices", () => {
  assert.deepEqual(getFlipTargets(0, 3), {
    canTurnPrev: false,
    canTurnNext: true,
    prevIdx: null,
    nextIdx: 1,
  });
  assert.deepEqual(getFlipTargets(1, 3), {
    canTurnPrev: true,
    canTurnNext: true,
    prevIdx: 0,
    nextIdx: 2,
  });
  assert.deepEqual(getFlipTargets(2, 3), {
    canTurnPrev: true,
    canTurnNext: false,
    prevIdx: 1,
    nextIdx: null,
  });
  assert.deepEqual(getFlipTargets(0, 1), {
    canTurnPrev: false,
    canTurnNext: false,
    prevIdx: null,
    nextIdx: null,
  });
});

test("resolveFlipDirection and shouldStartFlip guard transitions cleanly", () => {
  assert.equal(resolveFlipDirection(0, 1), "next");
  assert.equal(resolveFlipDirection(2, 1), "prev");
  assert.equal(resolveFlipDirection(1, 1), null);

  assert.equal(shouldStartFlip(false, 0, 1, 3), true);
  assert.equal(shouldStartFlip(true, 0, 1, 3), false);
  assert.equal(shouldStartFlip(false, 1, 1, 3), false);
  assert.equal(shouldStartFlip(false, 0, 3, 3), false);
  assert.equal(shouldStartFlip(false, 0, -1, 3), false);
  assert.ok(FLIP_DURATION_MS >= 450 && FLIP_DURATION_MS <= 1200);
});

test("getPageStackWeights shifts stacked paper thickness from right to left across pages", () => {
  const first = getPageStackWeights(0, 3);
  const middle = getPageStackWeights(1, 3);
  const last = getPageStackWeights(2, 3);

  assert.ok(first.rightEdges > first.leftEdges);
  assert.ok(last.leftEdges > last.rightEdges);
  assert.ok(middle.leftEdges >= first.leftEdges && middle.rightEdges <= first.rightEdges);
});

test("getFlipCornerLabel returns clear accessible labels", () => {
  assert.equal(getFlipCornerLabel("next", "FOLIO I.2"), "Turn to next page (FOLIO I.2)");
  assert.equal(getFlipCornerLabel("prev", "FOLIO I.1"), "Turn to previous page (FOLIO I.1)");
  assert.equal(getFlipCornerLabel("prev", undefined, true), "Turn back to contents and cover");
});
