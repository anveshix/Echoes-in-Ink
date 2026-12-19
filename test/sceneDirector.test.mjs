import test from "node:test";
import assert from "node:assert/strict";
import {
  getCinemaPlateIdx,
  getFolioPlayers,
  getShortPlateKind,
  resolvePhraseSceneCue,
} from "../src/utils/sceneDirector.ts";

const sampleLines = [
  {
    speaker: "narrator",
    speakerLabel: "NARRATOR",
    isDialogue: false,
    text: "Opening narration.",
    voiceRoleLabel: "Literary Narration",
  },
  {
    speaker: "mrs_bennet",
    speakerLabel: "MRS. BENNET",
    isDialogue: true,
    text: "My dear Mr. Bennet,",
    voiceRoleLabel: "Character Dialogue",
  },
  {
    speaker: "narrator",
    speakerLabel: "NARRATOR",
    isDialogue: false,
    text: "said his lady to him one day,",
    voiceRoleLabel: "Literary Narration",
  },
  {
    speaker: "mr_bennet",
    speakerLabel: "MR. BENNET",
    isDialogue: true,
    text: "You want to tell me, and I have no objection.",
    voiceRoleLabel: "Character Dialogue",
  },
  {
    speaker: "third_player",
    speakerLabel: "MISS ELIZABETH",
    isDialogue: true,
    text: "Indeed, papa.",
    voiceRoleLabel: "Character Dialogue",
  },
];

test("getFolioPlayers lists ordered unique speakers with turn counts", () => {
  const players = getFolioPlayers(sampleLines);
  assert.deepEqual(
    players.map((p) => ({ key: p.key, label: p.label, turns: p.turnCount })),
    [
      { key: "narrator", label: "NARRATOR", turns: 2 },
      { key: "mrs_bennet", label: "MRS. BENNET", turns: 1 },
      { key: "mr_bennet", label: "MR. BENNET", turns: 1 },
      { key: "third_player", label: "MISS ELIZABETH", turns: 1 },
    ]
  );
});

test("resolvePhraseSceneCue transitions plates and camera framing on speaker/role changes", () => {
  const opening = resolvePhraseSceneCue({
    lines: sampleLines,
    activeLineIdx: 0,
    plateCount: 3,
    pageIdx: 0,
  });
  assert.equal(opening.plateIdx, 0);
  assert.equal(opening.camera, "establishing");
  assert.equal(opening.beatLabel, "1 / 5");

  const mrs = resolvePhraseSceneCue({
    lines: sampleLines,
    activeLineIdx: 1,
    plateCount: 3,
    pageIdx: 0,
  });
  assert.equal(mrs.camera, "focus-left");
  assert.equal(mrs.isRoleChange, true);
  assert.match(mrs.stageCue, /Mrs\. Bennet/);

  const midNarration = resolvePhraseSceneCue({
    lines: sampleLines,
    activeLineIdx: 2,
    plateCount: 3,
    pageIdx: 0,
  });
  assert.equal(midNarration.plateIdx, 1);
  assert.equal(midNarration.camera, "pan-across");
  assert.equal(midNarration.isRoleChange, true);

  const mr = resolvePhraseSceneCue({
    lines: sampleLines,
    activeLineIdx: 3,
    plateCount: 3,
    pageIdx: 0,
  });
  assert.equal(mr.camera, "focus-right");
  assert.equal(mr.plateIdx, 1);
  assert.equal(mr.isRoleChange, true);

  const thirdPlayer = resolvePhraseSceneCue({
    lines: sampleLines,
    activeLineIdx: 4,
    plateCount: 3,
    pageIdx: 0,
  });
  assert.equal(thirdPlayer.plateIdx, 2);
  assert.equal(thirdPlayer.camera, "closeup");
});

test("resolvePhraseSceneCue respects single-plate books and pre/post-speech bounds", () => {
  const pre = resolvePhraseSceneCue({
    lines: sampleLines,
    activeLineIdx: -1,
    plateCount: 1,
    pageIdx: 0,
  });
  assert.equal(pre.plateIdx, 0);
  assert.equal(pre.camera, "establishing");

  const post = resolvePhraseSceneCue({
    lines: sampleLines,
    activeLineIdx: 999,
    plateCount: 1,
    pageIdx: 0,
  });
  assert.equal(post.plateIdx, 0);
  assert.equal(post.beatLabel, "5 / 5");
});

test("getShortPlateKind produces concise archival labels", () => {
  assert.equal(getShortPlateKind({ plateNumberRoman: "I", plateLabel: "PLATE I OF III", title: "Morning Room", illustrationPrompt: "" }, 0), "Diorama");
  assert.equal(getShortPlateKind({ plateNumberRoman: "I", plateLabel: "PLATE I OF III", title: "Morning Room", illustrationPrompt: "" }, 1), "Plate View");
  assert.equal(getShortPlateKind({ plateNumberRoman: "I", plateLabel: "CHARACTER SHEET", title: "Cast Sheet", illustrationPrompt: "" }, 2), "Cast Sheet");
});

test("getCinemaPlateIdx wraps continuously across Diorama, Plate View, and Cast Sheet", () => {
  assert.equal(getCinemaPlateIdx({ basePlateIdx: 0, cinemaStep: 0, plateCount: 3 }), 0);
  assert.equal(getCinemaPlateIdx({ basePlateIdx: 0, cinemaStep: 1, plateCount: 3 }), 1);
  assert.equal(getCinemaPlateIdx({ basePlateIdx: 0, cinemaStep: 2, plateCount: 3 }), 2);
  assert.equal(getCinemaPlateIdx({ basePlateIdx: 0, cinemaStep: 3, plateCount: 3 }), 0);
  assert.equal(getCinemaPlateIdx({ basePlateIdx: 1, cinemaStep: 2, plateCount: 3 }), 0);
  assert.equal(getCinemaPlateIdx({ basePlateIdx: 0, cinemaStep: 5, plateCount: 1 }), 0);
});
