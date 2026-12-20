import test from "node:test";
import assert from "node:assert/strict";
import {
  FLOCK_SHAPES,
  FLOCK_WORLDS,
  FLOCK_WORLD_LIST,
  buildFlockGroundSvg,
  computeFlockTarget,
  getSkyRampColors,
} from "../src/data/flockWorlds.ts";

test("FLOCK_WORLDS exposes all 8 worlds with 5-stop day and night ramps", () => {
  assert.equal(FLOCK_WORLD_LIST.length, 8);
  for (const w of FLOCK_WORLD_LIST) {
    assert.equal(w.day.length, 5);
    assert.equal(w.night.length, 5);
    const ramp = getSkyRampColors(w, 0.5);
    assert.equal(ramp.length, 5);
    assert.ok(ramp.every((c) => c.startsWith("rgb(")));
  }
  assert.equal(FLOCK_WORLDS.paper.water, 1);
  assert.equal(FLOCK_WORLDS.dusk.ground, "reeds");
});

test("computeFlockTarget returns finite 3D coordinates for all 9 shapes", () => {
  assert.equal(FLOCK_SHAPES.length, 9);
  const out = [0, 0, 0];
  for (const shape of FLOCK_SHAPES) {
    computeFlockTarget(
      shape.id,
      0.37,
      0.62,
      0.41,
      0.15,
      -0.25,
      0.3,
      1,
      2.4,
      740,
      700,
      900,
      out
    );
    assert.ok(Number.isFinite(out[0]), `${shape.id} x finite`);
    assert.ok(Number.isFinite(out[1]), `${shape.id} y finite`);
    assert.ok(Number.isFinite(out[2]), `${shape.id} z finite`);
  }
});

test("buildFlockGroundSvg draws procedural silhouettes for grounded worlds and empty for none", () => {
  assert.ok(buildFlockGroundSvg("dusk", 740, 700).includes("<path"));
  assert.ok(buildFlockGroundSvg("village", 740, 700).includes("flock-lamp"));
  assert.ok(buildFlockGroundSvg("city", 740, 700).includes("flock-lamp"));
  assert.ok(buildFlockGroundSvg("desert", 740, 700).includes("<path"));
  assert.ok(buildFlockGroundSvg("meadow", 740, 700).includes("<circle"));
  assert.equal(buildFlockGroundSvg("paper", 740, 700), "");
  assert.equal(buildFlockGroundSvg("ocean", 740, 700), "");
  assert.equal(buildFlockGroundSvg("space", 740, 700), "");
});
