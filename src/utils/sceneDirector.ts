import type { DialogueLine, StoryPlate } from "../types";

export type SceneCameraPreset =
  | "establishing"
  | "focus-left"
  | "focus-right"
  | "closeup"
  | "pan-across";

export interface FolioPlayer {
  key: string;
  label: string;
  voiceRoleLabel: string;
  isDialogue: boolean;
  turnCount: number;
}

export interface PhraseSceneCue {
  plateIdx: number;
  camera: SceneCameraPreset;
  stageCue: string;
  speakerKey: string;
  speakerLabel: string;
  isRoleChange: boolean;
  beatLabel: string;
}

function normalizeSpeakerKey(line?: DialogueLine | null): string {
  if (!line) return "narrator";
  return (line.speaker || line.speakerLabel || "narrator").trim().toLowerCase();
}

function formatSpeakerLabel(line?: DialogueLine | null): string {
  if (!line) return "NARRATOR";
  return (line.speakerLabel || line.speaker || "NARRATOR").trim().toUpperCase();
}

function toTitleCase(label: string): string {
  return label
    .toLowerCase()
    .split(/\s+/)
    .map((word) => {
      if (!word) return word;
      if (word.endsWith(".")) {
        return word[0].toUpperCase() + word.slice(1);
      }
      return word[0].toUpperCase() + word.slice(1);
    })
    .join(" ");
}

/**
 * Extracts ordered, unique players (Narrator + Characters) present on a folio.
 */
export function getFolioPlayers(lines: DialogueLine[] = []): FolioPlayer[] {
  const seen = new Map<string, FolioPlayer>();
  for (const line of lines) {
    const key = normalizeSpeakerKey(line);
    const existing = seen.get(key);
    if (existing) {
      existing.turnCount += 1;
      continue;
    }
    seen.set(key, {
      key,
      label: formatSpeakerLabel(line),
      voiceRoleLabel:
        line.voiceRoleLabel ||
        (line.isDialogue ? "Character Dialogue" : "Literary Narration"),
      isDialogue: Boolean(line.isDialogue),
      turnCount: 1,
    });
  }
  return Array.from(seen.values());
}

/**
 * Returns a concise archival label for each miniature plate thumbnail.
 */
export function getShortPlateKind(plate: StoryPlate | undefined, idx: number): string {
  const label = (plate?.plateLabel || "").toUpperCase();
  const title = (plate?.title || "").toUpperCase();
  if (label.includes("CHARACTER") || title.includes("CHARACTER") || title.includes("CAST")) {
    return "Cast Sheet";
  }
  if (idx === 0) return "Diorama";
  if (idx === 1) return "Plate View";
  return "Plate " + (idx + 1);
}

/**
 * Advances the active illustration through all available plates (Diorama,
 * Plate View, Cast Sheet) as a continuous ambient cinema reel while reading.
 */
export function getCinemaPlateIdx(params: {
  basePlateIdx: number;
  cinemaStep: number;
  plateCount: number;
}): number {
  const safeCount = Math.max(1, params.plateCount);
  if (safeCount <= 1) return 0;
  const safeBase = Math.max(0, Math.min(safeCount - 1, Math.floor(params.basePlateIdx)));
  const safeStep = Math.max(0, Math.floor(params.cinemaStep));
  return (safeBase + safeStep) % safeCount;
}

/**
 * Computes which plate, camera framing, and archival stage cue should play
 * for the current phrase so the left panel moves naturally like an old-days
 * illustrated panorama whenever the scene, speaker, or player role shifts.
 */
export function resolvePhraseSceneCue(params: {
  lines: DialogueLine[];
  activeLineIdx: number;
  plateCount: number;
  pageIdx: number;
}): PhraseSceneCue {
  const { lines, activeLineIdx, plateCount, pageIdx } = params;
  const safePlateCount = Math.max(1, plateCount);
  const totalLines = lines.length;

  const dialogueSpeakers: string[] = [];
  for (const line of lines) {
    if (!line.isDialogue) continue;
    const key = normalizeSpeakerKey(line);
    if (!dialogueSpeakers.includes(key)) {
      dialogueSpeakers.push(key);
    }
  }

  // Pre-speech opening state
  if (totalLines === 0 || activeLineIdx < 0) {
    return {
      plateIdx: 0,
      camera: "establishing",
      stageCue: "Curtain Rise · Establishing Diorama",
      speakerKey: "narrator",
      speakerLabel: "NARRATOR",
      isRoleChange: false,
      beatLabel: totalLines > 0 ? `0 / ${totalLines}` : "0 / 0",
    };
  }

  // Post-speech closing state on folio
  if (activeLineIdx >= 999) {
    const closingPlate = safePlateCount > 1 ? 1 : 0;
    return {
      plateIdx: closingPlate,
      camera: "establishing",
      stageCue: "Scene Close · Resting Engraving",
      speakerKey: "narrator",
      speakerLabel: "NARRATOR",
      isRoleChange: true,
      beatLabel: `${totalLines} / ${totalLines}`,
    };
  }

  const safeIdx = Math.max(0, Math.min(totalLines - 1, activeLineIdx));
  const line = lines[safeIdx];
  const prevLine = safeIdx > 0 ? lines[safeIdx - 1] : null;
  const speakerKey = normalizeSpeakerKey(line);
  const prevSpeakerKey = prevLine ? normalizeSpeakerKey(prevLine) : null;
  const speakerLabel = formatSpeakerLabel(line);
  const isRoleChange = prevLine === null ? safeIdx === 0 : speakerKey !== prevSpeakerKey;
  const beatLabel = `${safeIdx + 1} / ${totalLines}`;

  // Explicit per-line plate override if authored with plateIndex > 0
  if (typeof line.plateIndex === "number" && line.plateIndex > 0 && line.plateIndex < safePlateCount) {
    const charSlot = dialogueSpeakers.indexOf(speakerKey);
    return {
      plateIdx: line.plateIndex,
      camera: line.isDialogue
        ? charSlot % 2 === 0
          ? "focus-left"
          : "focus-right"
        : "pan-across",
      stageCue: line.isDialogue
        ? `${toTitleCase(speakerLabel)} · Plate ${line.plateIndex + 1}`
        : `Narrative Scene · Plate ${line.plateIndex + 1}`,
      speakerKey,
      speakerLabel,
      isRoleChange,
      beatLabel,
    };
  }

  // Opening phrase on a folio: establish the 3D Pop-Up Diorama (or alternate plate on later folios)
  if (safeIdx === 0 && !line.isDialogue) {
    const startPlate = pageIdx >= 2 && safePlateCount > 1 ? 1 : 0;
    return {
      plateIdx: startPlate,
      camera: pageIdx === 0 ? "establishing" : "pan-across",
      stageCue:
        startPlate === 0
          ? "Opening Tableau · Establishing Stage"
          : "Next Folio · Illustrated Plate",
      speakerKey,
      speakerLabel,
      isRoleChange,
      beatLabel,
    };
  }

  // Character dialogue turns: shift camera toward speaker and gently cycle archival plates
  if (line.isDialogue) {
    const charSlot = Math.max(0, dialogueSpeakers.indexOf(speakerKey));
    const dialogueTurnOrder = lines
      .slice(0, safeIdx + 1)
      .filter((l) => l.isDialogue).length;

    let plateIdx = 0;
    let camera: SceneCameraPreset = charSlot % 2 === 0 ? "focus-left" : "focus-right";
    let cueSuffix = charSlot % 2 === 0 ? "Stage Left" : "Stage Right";

    if (charSlot >= 2 && safePlateCount > 2) {
      // Third+ distinct character introduces the full ensemble Character Reference Sheet
      plateIdx = 2;
      camera = "closeup";
      cueSuffix = "Cast Sheet";
    } else if (dialogueTurnOrder >= 3 && safePlateCount > 2 && dialogueTurnOrder % 3 === 0) {
      // Periodic ensemble view so the player sees the character study sheet in motion
      plateIdx = 2;
      camera = "establishing";
      cueSuffix = "Cast Study";
    } else if (pageIdx > 0 && dialogueTurnOrder % 2 === 0 && safePlateCount > 1) {
      plateIdx = 1;
      camera = charSlot % 2 === 0 ? "focus-left" : "focus-right";
      cueSuffix = charSlot % 2 === 0 ? "Watercolour Left" : "Watercolour Right";
    } else if (pageIdx === 0 && dialogueTurnOrder >= 2 && safePlateCount > 1) {
      plateIdx = 1;
      camera = "focus-right";
      cueSuffix = "Illustrated Dialogue";
    }

    return {
      plateIdx: Math.min(plateIdx, safePlateCount - 1),
      camera,
      stageCue: `${toTitleCase(speakerLabel)} · ${cueSuffix}`,
      speakerKey,
      speakerLabel,
      isRoleChange,
      beatLabel,
    };
  }

  // Intervening narrative beats: glide across the 2D watercolour engraving plate
  const isFinalLine = safeIdx === totalLines - 1;
  const narrativePlateIdx =
    safePlateCount > 1 ? (isFinalLine ? 0 : 1) : 0;
  return {
    plateIdx: narrativePlateIdx,
    camera: isFinalLine ? "establishing" : "pan-across",
    stageCue: isFinalLine
      ? "Scene Turn · Full Tableau"
      : "Narrative Beat · Illustrated Plate",
    speakerKey,
    speakerLabel,
    isRoleChange,
    beatLabel,
  };
}
