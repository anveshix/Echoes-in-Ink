import React, { useEffect, useRef, useState } from "react";
import {
  ALL_CLASSIC_STORYBOOKS,
  EDITION_PALETTES,
  FAIRYTALE_COMMISSION_PROMPTS,
  GEMINI_TTS_VOICES,
  INITIAL_SHOWCASE_STORYBOOK,
  VISUAL_STYLE_PRESETS,
} from "./data/presets";
import {
  AGENTS_MD_CONTENT,
  DEFAULT_MANAGED_AGENT_ID,
  DEFAULT_MANAGED_AGENT_MODEL,
  GEMINI_API_CLI_INSTALL_CMD,
} from "./services/inlineAgentBundle";
import {
  generateStudioIllustration,
  runManagedAgentStorybook,
  synthesizeStudioPageAudio,
} from "./services/storybookAgentService";
import { AgentLogEntry, Storybook, StorybookPalette } from "./types";
import ExportStudioModal from "./components/ExportStudioModal";
import FlipbookCornerCurl from "./components/FlipbookCornerCurl";
import FlipbookTurningLeaf from "./components/FlipbookTurningLeaf";
import { EchoesInInkMark } from "./components/EchoesInInkMark";
import { FlockCoverPage } from "./components/FlockCoverPage";
import { FutureBookshelf } from "./components/FutureBookshelf";
import {
  type AddShelfBookInput,
  type ShelfBook,
  createShelfBook,
  loadPersistedShelfState,
  moveShelfBook,
  sanitizeShelfBooksFromStorage,
  savePersistedShelfState,
} from "./data/bookshelf";
import {
  ambientChamberScore,
  resolveScoreMoodForBookId,
} from "./utils/ambientScore";
import {
  FLIP_DURATION_MS,
  type FlipDirection,
  getFlipCornerLabel,
  getFlipTargets,
  getPageStackWeights,
  resolveFlipDirection,
  shouldStartFlip,
} from "./utils/flipbook";
import {
  getCinemaPlateIdx,
  resolvePhraseSceneCue,
} from "./utils/sceneDirector";
import { loadExpandedStorybook } from "./data/fullBookLoader";
import { musicCredit } from "./utils/musicCredit";
import { plateCreditText } from "./utils/credits";
import { CreditsPanel } from "./components/CreditsPanel";
import { PageNarrationButton } from "./components/PageNarrationButton";
import { initialShelfBooks, openShelfBook } from "./utils/libraryShelf";
import {
  buildChapterIndex,
  loadReadingProgress,
  pageUsesStudioAudio,
  saveReadingProgress,
} from "./utils/fullBook";

const ROMAN_NUMERALS = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

const PIPELINE_STAGES = [
  {
    index: 0,
    code: "STAGE I · SANDBOX & GEMINI-API-CLI",
    title:
      "Provisioning the Managed Agent container and installing the latest release of gemini-api-cli in the workspace.",
  },
  {
    index: 1,
    code: "STAGE II · DRAMATURGY & FOLIO SPEC",
    title:
      "Adapting the literary chapter into three balanced folios of narration and dialogue turns with anonymous period character descriptions.",
  },
  {
    index: 2,
    code: "STAGE III · ARCHIVAL PLATES & DIORAMA",
    title:
      "Painting the 16:9 character reference sheet and three 1810s pen-and-ink watercolour plates on #F6F2EA cream paper.",
  },
  {
    index: 3,
    code: "STAGE IV · MULTI-VOICE PERFORMANCE",
    title:
      "Synthesizing and mastering distinct 24 kHz dialogue and narration turns with natural breath pauses and room tone.",
  },
  {
    index: 4,
    code: "STAGE V · CHAMBER SCORE & BINDING",
    title:
      "Composing the Lyria 3.5 acoustic chamber score and binding all three folios into the open-book spread.",
  },
];

// Persistent Audio elements stored outside #root so VDOM re-renders never interrupt playback
function getMasterAudioEl(): HTMLAudioElement | null {
  if (typeof window === "undefined" || typeof Audio === "undefined") return null;
  const w = window as any;
  if (!w.__folioMasterAudioEl) {
    const el = new Audio();
    el.preload = "auto";
    w.__folioMasterAudioEl = el;
  }
  return w.__folioMasterAudioEl;
}

function getMusicAudioEl(): HTMLAudioElement | null {
  if (typeof window === "undefined" || typeof Audio === "undefined") return null;
  const w = window as any;
  if (!w.__folioMusicAudioEl) {
    const el = new Audio();
    el.preload = "auto";
    el.loop = true;
    w.__folioMusicAudioEl = el;
  }
  return w.__folioMusicAudioEl;
}

// Ensures any storybook (including newly commissioned Managed Agent books) has exact startSec/endSec
function ensureBookTimeline(book: Storybook): Storybook {
  if (book.isFullBookLoaded) {
    return book;
  }
  const firstTurn = book.pages?.[0]?.dialogueLines?.[0];
  if (typeof firstTurn?.startSec === "number" && typeof firstTurn?.endSec === "number") {
    return book;
  }

  const titleEnd = book.titleCardEndSec ?? 2.6;
  let cursor = titleEnd + 2.8; // 5.4s first speech start (after 2.6s title card + 2.8s page turn & pop-up unfold)

  const pages = (book.pages || []).map((page, pIdx) => {
    const folioStart = pIdx === 0 ? titleEnd : cursor;
    if (pIdx > 0) {
      cursor += 0.85; // Folio crossfade / page-turn beat before first turn on new folio
    }
    const lines = (page.dialogueLines || []).map((line) => {
      const dur = Math.max(
        1.4,
        Number(line.durationSeconds || Math.max(2.4, (line.text || "").length / 15))
      );
      const startSec = Number(cursor.toFixed(3));
      const endSec = Number((cursor + dur).toFixed(3));
      cursor = endSec + (line.isDialogue ? 0.36 : 0.48);
      return {
        ...line,
        durationSeconds: dur,
        startSec,
        endSec,
      };
    });
    const folioEnd = Number((cursor + 0.4).toFixed(3));
    cursor = folioEnd;
    return {
      ...page,
      sceneIdx: typeof page.sceneIdx === "number" ? page.sceneIdx : pIdx,
      startSec: Number(folioStart.toFixed(3)),
      endSec: folioEnd,
      dialogueLines: lines,
    };
  });

  const totalDurationSeconds = Number(Math.max(book.totalDurationSeconds || 0, cursor + 1.2).toFixed(2));
  return {
    ...book,
    titleCardEndSec: titleEnd,
    totalDurationSeconds,
    pages,
  };
}

function formatTimecode(sec: number): string {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem < 10 ? "0" : ""}${rem}`;
}

export default function App() {
  // Primary folio view state:
  // "cover" = Open-Book Title & Commission Folio Spread (Home Page)
  // "crafting" = Open-Book Illuminator's Progress Spread while Managed Agent crafts the edition
  // "reader" = Open-Book Literary & Plate Spread (matches classic_novels_opening_chapters.mp4)
  const [viewMode, setViewMode] = useState<"cover" | "commission" | "crafting" | "reader">("cover");
  const [coverSettleSignal, setCoverSettleSignal] = useState<number>(0);
  const [isPageTurning, setIsPageTurning] = useState<boolean>(false);
  const [isRightFolioFading, setIsRightFolioFading] = useState<boolean>(false);
  const [isDioramaUnfolding, setIsDioramaUnfolding] = useState<boolean>(false);
  const [showOpeningTitleCard, setShowOpeningTitleCard] = useState<boolean>(false);
  const [showTitleCardModal, setShowTitleCardModal] = useState<boolean>(false);
  const [showAgentSpecModal, setShowAgentSpecModal] = useState<boolean>(false);
  const [showExportModal, setShowExportModal] = useState<boolean>(false);
  const [flipState, setFlipState] = useState<{
    direction: FlipDirection;
    fromIdx: number;
    toIdx: number;
  } | null>(null);
  const flipTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Active Storybook & Classic Library
  const [storybook, setStorybook] = useState<Storybook>(() =>
    ensureBookTimeline(INITIAL_SHOWCASE_STORYBOOK)
  );
  const [library, setLibrary] = useState<Storybook[]>(() =>
    ALL_CLASSIC_STORYBOOKS.map(ensureBookTimeline)
  );
  const [shelfBooks, setShelfBooks] = useState<ShelfBook[]>(() => {
    const initial = initialShelfBooks(ALL_CLASSIC_STORYBOOKS);
    const saved = loadPersistedShelfState();
    return sanitizeShelfBooksFromStorage(initial, saved);
  });
  const [addBookModalOpen, setAddBookModalOpen] = useState<boolean>(false);
  const [creditsOpen, setCreditsOpen] = useState<boolean>(false);
  const [addModalInitialTab, setAddModalInitialTab] = useState<"catalog" | "custom">("catalog");
  const [isScrolledPastHero, setIsScrolledPastHero] = useState<boolean>(false);
  const [currentPageIdx, setCurrentPageIdx] = useState<number>(0);

  useEffect(() => {
    savePersistedShelfState(shelfBooks);
  }, [shelfBooks]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onScroll = () => {
      setIsScrolledPastHero(window.scrollY > 220);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  // activeLineIdx: -1 = pre-speech (all turns on folio in state-future 38% ink),
  // 0..N-1 = currently spoken turn in state-active 100% ink,
  // 999 = post-speech on folio (all turns on folio settled into state-past 50% ink)
  const [activeLineIdx, setActiveLineIdx] = useState<number>(-1);
  const [playbackTimeSec, setPlaybackTimeSec] = useState<number>(0);
  const [manualPlateIdx, setManualPlateIdx] = useState<number | null>(null);
  const [cinemaStep, setCinemaStep] = useState<number>(0);

  // Commission Folio State
  const [commissionPrompt, setCommissionPrompt] = useState<string>(
    FAIRYTALE_COMMISSION_PROMPTS[0].prompt
  );
  const [selectedPaletteKey, setSelectedPaletteKey] = useState<string>("regency");
  const [visualStyle, setVisualStyle] = useState<string>(VISUAL_STYLE_PRESETS[0].value);
  const [narratorVoice, setNarratorVoice] = useState<string>("Kore");
  const [agentName, setAgentName] = useState<string>(DEFAULT_MANAGED_AGENT_ID);
  const [modelName, setModelName] = useState<string>(DEFAULT_MANAGED_AGENT_MODEL);

  // Managed Agent Execution State
  const [isRunningAgent, setIsRunningAgent] = useState<boolean>(false);
  const [activeStageIdx, setActiveStageIdx] = useState<number>(0);
  const [activeStageLabel, setActiveStageLabel] = useState<string>("Ready");
  const [agentLogs, setAgentLogs] = useState<AgentLogEntry[]>([]);
  const [environmentId, setEnvironmentId] = useState<string | undefined>(undefined);
  const [interactionId, setInteractionId] = useState<string | undefined>(undefined);
  const [agentError, setAgentError] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Audio Playback & Chamber Score State
  const [isPlayingAudio, setIsPlayingAudio] = useState<boolean>(false);
  const [isMusicEnabled, setIsMusicEnabled] = useState<boolean>(true);
  const [audioVolume, setAudioVolume] = useState<number>(() => {
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        const savedVol = window.localStorage.getItem("echoes_in_ink_volume_v1");
        if (savedVol !== null && savedVol.trim() !== "") {
          const raw = Number(savedVol);
          if (Number.isFinite(raw) && raw >= 0 && raw <= 1) return raw;
        }
      }
    } catch {}
    return 0.85;
  });
  const [fontScale, setFontScale] = useState<number>(() => {
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        const savedScale = window.localStorage.getItem("echoes_in_ink_font_scale_v1");
        if (savedScale !== null && savedScale.trim() !== "") {
          const raw = Number(savedScale);
          if (Number.isFinite(raw) && raw >= 0.85 && raw <= 1.3) return raw;
        }
      }
    } catch {}
    return 1;
  });
  const [isSynthesizingAudio, setIsSynthesizingAudio] = useState<boolean>(false);
  const [isRegeneratingPlate, setIsRegeneratingPlate] = useState<boolean>(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const MUSIC_AMBIENT_BASE = 0.28;
  const computeMusicVolume = (
    userVol: number,
    musicEnabled: boolean,
    narrating: boolean,
    duckRatio?: number
  ) => {
    if (!musicEnabled) return 0;
    const duck = typeof duckRatio === "number" && duckRatio >= 0 && duckRatio <= 1 ? duckRatio : 0.18;
    return Math.max(0, Math.min(1, userVol * MUSIC_AMBIENT_BASE * (narrating ? duck : 1)));
  };

  useEffect(() => {
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.setItem("echoes_in_ink_font_scale_v1", String(fontScale));
      }
    } catch {}
  }, [fontScale]);

  useEffect(() => {
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.setItem("echoes_in_ink_volume_v1", String(audioVolume));
      }
    } catch {}
    const masterEl = getMasterAudioEl();
    if (masterEl) masterEl.volume = audioVolume;
    const musicEl = getMusicAudioEl();
    if (musicEl) {
      const targetVol = computeMusicVolume(
        audioVolume,
        isMusicEnabled,
        isPlayingAudio,
        storybook.musicDuckVolume
      );
      musicEl.volume = targetVol;
    }
    if (isMusicEnabled) {
      ambientChamberScore.setVolume(
        isPlayingAudio ? audioVolume * (storybook.musicDuckVolume ?? 0.18) : audioVolume
      );
    } else {
      ambientChamberScore.stop();
    }
  }, [audioVolume, isMusicEnabled, isPlayingAudio, storybook.musicDuckVolume, storybook.backgroundMusicUrl, currentPageIdx]);

  // Mutable refs for 60fps/80ms timeline loop so closures never read stale state
  const virtualClockRef = useRef<number>(0);
  const lastWallClockMsRef = useRef<number>(0);
  const currentPageIdxRef = useRef<number>(0);
  const activeLineIdxRef = useRef<number>(-1);
  const showOpeningTitleCardRef = useRef<boolean>(false);
  const lastSpokenTurnKeyRef = useRef<string>("");
  const speechTokenRef = useRef<number>(0);
  const [savedProgressPageIdx, setSavedProgressPageIdx] = useState<number | null>(null);
  const [pageJumpDraft, setPageJumpDraft] = useState<string>("1");

  currentPageIdxRef.current = currentPageIdx;
  activeLineIdxRef.current = activeLineIdx;
  showOpeningTitleCardRef.current = showOpeningTitleCard;

  useEffect(() => {
    setPageJumpDraft(String(currentPageIdx + 1));
    if (viewMode === "reader" && storybook.isFullBookLoaded && currentPageIdx >= 0) {
      saveReadingProgress(storybook.id, currentPageIdx);
    }
  }, [currentPageIdx, viewMode, storybook.id, storybook.isFullBookLoaded]);

  // Active Palette CSS Variables
  const activePalette: StorybookPalette =
    viewMode === "cover"
      ? EDITION_PALETTES[selectedPaletteKey]?.palette || EDITION_PALETTES.regency.palette
      : storybook.palette || EDITION_PALETTES.regency.palette;

  const paletteCssVars = {
    "--folio-paper": activePalette.paper,
    "--folio-card": activePalette.card,
    "--folio-ink": activePalette.ink,
    "--folio-muted": activePalette.muted,
    "--folio-accent": activePalette.accent,
    "--folio-rule": activePalette.rule,
  } as React.CSSProperties;

  const currentPage = storybook.pages[currentPageIdx] || storybook.pages[0];
  const dialogueLines = currentPage?.dialogueLines || [];
  const resolvedActiveLineIdx =
    activeLineIdx >= 0 && activeLineIdx < dialogueLines.length
      ? activeLineIdx
      : activeLineIdx >= 999 && dialogueLines.length > 0
      ? dialogueLines.length - 1
      : 0;
  const activeLine = dialogueLines[resolvedActiveLineIdx] || dialogueLines[0];

  const totalScenesRoman =
    ROMAN_NUMERALS[Math.max(0, storybook.pages.length - 1)] || "III";
  const currentSceneIdx =
    typeof currentPage?.sceneIdx === "number" ? currentPage.sceneIdx : currentPageIdx;
  const currentSceneRoman = ROMAN_NUMERALS[currentSceneIdx] || "I";

  const plates =
    currentPage?.plates && currentPage.plates.length > 0
      ? currentPage.plates
      : [
          {
            plateNumberRoman: currentSceneRoman,
            plateLabel: `PLATE ${currentSceneRoman} OF ${totalScenesRoman}`,
            title: currentPage?.imageCaption || storybook.title,
            illustrationPrompt:
              currentPage?.illustrationPrompt || storybook.coverImagePrompt,
            imageUrl:
              currentPage?.dioramaUrl ||
              currentPage?.imageUrl ||
              storybook.coverImageUrl,
          },
        ];

  const sceneCue = resolvePhraseSceneCue({
    lines: dialogueLines,
    activeLineIdx,
    plateCount: plates.length,
    pageIdx: currentPageIdx,
  });

  const hasArchivalPrimaryPlate = Boolean(plates[0]?.isArchivalScan);
  const resolvedPlateIdx =
    manualPlateIdx !== null
      ? Math.min(manualPlateIdx, plates.length - 1)
      : getCinemaPlateIdx({
          basePlateIdx: hasArchivalPrimaryPlate ? 0 : sceneCue.plateIdx,
          cinemaStep,
          plateCount: plates.length,
        });
  const currentPlate = plates[resolvedPlateIdx] || plates[0];

  const canonicalPlateLabel =
    currentPlate?.plateLabel &&
    currentPlate.plateLabel.startsWith("PLATE ") &&
    !currentPlate.plateLabel.endsWith("OF I")
      ? currentPlate.plateLabel
      : `PLATE ${currentSceneRoman} OF ${totalScenesRoman}`;

  // Flipbook helpers: compute corner targets, paper-edge weights, and stationary
  // left/right page indices so the 3D turning leaf sweeps cleanly with zero flicker
  const flipTargets = getFlipTargets(currentPageIdx, storybook.pages.length);
  const stackWeights = getPageStackWeights(currentPageIdx, storybook.pages.length);
  const leftDisplayPageIdx = flipState
    ? flipState.direction === "next"
      ? flipState.fromIdx
      : flipState.toIdx
    : currentPageIdx;
  const rightDisplayPageIdx = flipState
    ? flipState.direction === "next"
      ? flipState.toIdx
      : flipState.fromIdx
    : currentPageIdx;

  const leftDisplayPage = storybook.pages[leftDisplayPageIdx] || currentPage;
  const leftSceneIdx =
    typeof leftDisplayPage?.sceneIdx === "number"
      ? leftDisplayPage.sceneIdx
      : leftDisplayPageIdx;
  const leftSceneRoman = ROMAN_NUMERALS[leftSceneIdx] || "I";
  const leftPlates =
    leftDisplayPage?.plates && leftDisplayPage.plates.length > 0
      ? leftDisplayPage.plates
      : [
          {
            plateNumberRoman: leftSceneRoman,
            plateLabel: `PLATE ${leftSceneRoman} OF ${totalScenesRoman}`,
            title: leftDisplayPage?.imageCaption || storybook.title,
            illustrationPrompt:
              leftDisplayPage?.illustrationPrompt || storybook.coverImagePrompt,
            imageUrl:
              leftDisplayPage?.dioramaUrl ||
              leftDisplayPage?.imageUrl ||
              storybook.coverImageUrl,
          },
        ];
  const leftDisplayPlate =
    leftDisplayPageIdx === currentPageIdx
      ? currentPlate
      : leftPlates[0] || currentPlate;
  const leftDisplayPlateLabel =
    leftDisplayPlate?.plateLabel &&
    ((leftDisplayPlate.plateLabel.startsWith("PLATE ") &&
      !leftDisplayPlate.plateLabel.endsWith("OF I")) ||
      leftDisplayPlate.isArchivalScan ||
      leftDisplayPlate.plateLabel.startsWith("CH. ") ||
      leftDisplayPlate.plateLabel.startsWith("1894 "))
      ? leftDisplayPlate.plateLabel
      : `PLATE ${leftSceneRoman} OF ${totalScenesRoman}`;
  const leftDisplayLines = leftDisplayPage?.dialogueLines || [];
  const leftDisplaySceneCue =
    leftDisplayPageIdx === currentPageIdx
      ? sceneCue
      : resolvePhraseSceneCue({
          lines: leftDisplayLines,
          activeLineIdx: flipState ? 0 : activeLineIdx,
          plateCount: leftPlates.length,
          pageIdx: leftDisplayPageIdx,
        });
  const leftDisplayActivePlateIdx =
    leftDisplayPageIdx === currentPageIdx
      ? resolvedPlateIdx
      : getCinemaPlateIdx({
          basePlateIdx: leftDisplaySceneCue.plateIdx,
          cinemaStep: 0,
          plateCount: leftPlates.length,
        });
  const leftCameraClass = !flipState
    ? `scene-camera-${leftDisplaySceneCue.camera}`
    : "scene-camera-establishing";

  const rightDisplayPage = storybook.pages[rightDisplayPageIdx] || currentPage;
  const rightDisplayLines = rightDisplayPage?.dialogueLines || [];
  const isRightDisplayCurrent = !flipState || rightDisplayPageIdx === flipState.toIdx;
  const rightDisplayActiveLineIdx = isRightDisplayCurrent ? activeLineIdx : -1;
  const rightResolvedActiveLineIdx =
    rightDisplayActiveLineIdx >= 0 && rightDisplayActiveLineIdx < rightDisplayLines.length
      ? rightDisplayActiveLineIdx
      : rightDisplayActiveLineIdx >= 999 && rightDisplayLines.length > 0
      ? rightDisplayLines.length - 1
      : 0;
  const rightDisplayActiveLine =
    rightDisplayLines[rightResolvedActiveLineIdx] || rightDisplayLines[0];

  // Calculate continuous reading progress [0..1] for the 2px right-page footer filament
  const titleEndSec = storybook.titleCardEndSec ?? 2.6;
  const totalDurSec = storybook.totalDurationSeconds || 113.25;
  const activeBookPages = storybook.pages || [];
  const activePage = activeBookPages[currentPageIdx] || activeBookPages[0];
  const isFullEdition = Boolean(storybook.isFullBookLoaded && activeBookPages.length > 12);
  const chapterIndex = React.useMemo(
    () => buildChapterIndex(activeBookPages),
    [activeBookPages]
  );
  const chapterProgress = isFullEdition
    ? Math.max(0, Math.min(1, (currentPageIdx + 1) / Math.max(1, activeBookPages.length)))
    : Math.max(
        0,
        Math.min(1, (playbackTimeSec - titleEndSec) / Math.max(1, totalDurSec - titleEndSec))
      );

  // Helper to speak a non-MP4 turn with distinct character voice profiles
  const speakDialogueLine = (
    line: { text: string; ttsText?: string; voiceName?: string; isDialogue?: boolean },
    onEnd?: () => void
  ) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    try {
      const token = ++speechTokenRef.current;
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(
        line.ttsText || line.text.replace(/[“”"]/g, "")
      );
      const voiceKey = (line.voiceName || "").toLowerCase();
      if (voiceKey === "charon") {
        utter.pitch = 0.88;
        utter.rate = 0.94;
      } else if (voiceKey === "fenrir") {
        // Warm, measured Victorian baritone (Dr. Watson)
        utter.pitch = 0.9;
        utter.rate = 0.95;
      } else if (voiceKey === "orus") {
        // Crisp, keen intellectual tenor (Sherlock Holmes)
        utter.pitch = 0.97;
        utter.rate = 1.02;
      } else if (voiceKey === "aoede") {
        utter.pitch = 1.07;
        utter.rate = 0.99;
      } else {
        utter.pitch = 1.0;
        utter.rate = 0.97;
      }
      utter.volume = Math.max(0, Math.min(1, audioVolume));
      const available = window.speechSynthesis.getVoices?.() || [];
      if (available.length > 0) {
        const english = available.filter((v) => /^en/i.test(v.lang));
        if (english.length > 1) {
          const picked =
            voiceKey === "charon" || voiceKey === "fenrir"
              ? english.find((v) => /male|daniel|david|george|thomas|alex|arthur/i.test(v.name)) || english[1]
              : voiceKey === "orus"
              ? english.find((v) => /oliver|daniel|arthur|thomas|david|male/i.test(v.name)) || english[Math.min(2, english.length - 1)]
              : voiceKey === "aoede"
              ? english.find((v) => /female|samantha|karen|serena|victoria|kate|moira/i.test(v.name)) || english[Math.min(2, english.length - 1)]
              : english[0];
          if (picked) utter.voice = picked;
        }
      }
      if (onEnd) {
        utter.onend = () => {
          if (speechTokenRef.current === token) {
            onEnd();
          }
        };
      }
      window.speechSynthesis.speak(utter);
    } catch {}
  };

  // Speak a continuation page sequentially from `startLineIdx` using Web Speech API
  const playSpeechPageFromLine = (
    targetBook: Storybook,
    pageIdx: number,
    lineIdx: number
  ) => {
    const pages = targetBook.pages || [];
    const targetPage = pages[pageIdx];
    const lines = targetPage?.dialogueLines || [];
    const safeLineIdx = Math.max(0, Math.min(lineIdx, Math.max(0, lines.length - 1)));
    const line = lines[safeLineIdx];
    if (!line) {
      stopAllPlayback();
      return;
    }

    currentPageIdxRef.current = pageIdx;
    activeLineIdxRef.current = safeLineIdx;
    setCurrentPageIdx(pageIdx);
    setActiveLineIdx(safeLineIdx);
    lastSpokenTurnKeyRef.current = `${targetBook.id}_${pageIdx}_${safeLineIdx}`;

    const masterEl = getMasterAudioEl();
    if (masterEl) {
      masterEl.onloadedmetadata = null;
      masterEl.pause();
    }

    const musicEl = getMusicAudioEl();
    if (isMusicEnabled) {
      if (musicEl && targetBook.backgroundMusicUrl) {
        ambientChamberScore.stop();
        if (musicEl.getAttribute("data-music-src") !== targetBook.backgroundMusicUrl) {
          musicEl.src = targetBook.backgroundMusicUrl;
          musicEl.setAttribute("data-music-src", targetBook.backgroundMusicUrl);
        }
        musicEl.volume = computeMusicVolume(
          audioVolume,
          true,
          true,
          targetBook.musicDuckVolume
        );
        musicEl.play().catch(() => {});
      } else {
        if (musicEl) musicEl.pause();
        ambientChamberScore.start(
          resolveScoreMoodForBookId(targetBook.id),
          audioVolume * (targetBook.musicDuckVolume ?? 0.18)
        );
      }
    } else {
      if (musicEl) musicEl.pause();
      ambientChamberScore.stop();
    }

    setIsPlayingAudio(true);
    speakDialogueLine(line, () => {
      if (safeLineIdx + 1 < lines.length) {
        playSpeechPageFromLine(targetBook, pageIdx, safeLineIdx + 1);
      } else if (pageIdx + 1 < pages.length) {
        const nextIdx = pageIdx + 1;
        clearFlipState();
        setFlipState({ direction: "next", fromIdx: pageIdx, toIdx: nextIdx });
        flipTimerRef.current = setTimeout(() => {
          setFlipState(null);
          flipTimerRef.current = null;
        }, FLIP_DURATION_MS);
        playSpeechPageFromLine(targetBook, nextIdx, 0);
      } else {
        stopAllPlayback();
      }
    });
  };

  // Stop all active audio & timers cleanly
  const stopAllPlayback = () => {
    speechTokenRef.current += 1;
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    const masterEl = getMasterAudioEl();
    if (masterEl) {
      masterEl.onloadedmetadata = null;
      masterEl.pause();
    }
    const musicEl = getMusicAudioEl();
    if (musicEl) {
      musicEl.pause();
    }
    ambientChamberScore.stop();
    setIsPlayingAudio(false);
  };

  useEffect(() => {
    return () => {
      if (flipTimerRef.current) {
        clearTimeout(flipTimerRef.current);
        flipTimerRef.current = null;
      }
      stopAllPlayback();
    };
  }, []);

  // Synchronize audio source & start auto-narration at `startAtSec`
  const startBookNarration = (
    targetBook: Storybook,
    startAtSec: number = 0,
    withOpeningTitleCard: boolean = true
  ) => {
    const normalized = ensureBookTimeline(targetBook);
    const masterEl = getMasterAudioEl();
    const musicEl = getMusicAudioEl();

    speechTokenRef.current += 1;
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }

    virtualClockRef.current = startAtSec;
    lastWallClockMsRef.current = typeof performance !== "undefined" ? performance.now() : Date.now();
    lastSpokenTurnKeyRef.current = "";
    setPlaybackTimeSec(startAtSec);

    const shouldShowIntroTitle = withOpeningTitleCard && startAtSec < 1.8;
    setShowOpeningTitleCard(shouldShowIntroTitle);
    showOpeningTitleCardRef.current = shouldShowIntroTitle;

    if (!shouldShowIntroTitle) {
      setIsDioramaUnfolding(true);
      setTimeout(() => setIsDioramaUnfolding(false), 1350);
    }

    // Play the mastered multi-voice + Lyria 3.5 MP4/WAV track if available
    if (pageUsesStudioAudio(normalized, normalized.pages?.[0]) && masterEl && normalized.masterAudioUrl) {
      if (musicEl) musicEl.pause();
      ambientChamberScore.stop();
      const currentSrc = masterEl.getAttribute("data-book-src") || "";
      masterEl.onloadedmetadata = null;
      if (currentSrc !== normalized.masterAudioUrl) {
        masterEl.src = normalized.masterAudioUrl;
        masterEl.setAttribute("data-book-src", normalized.masterAudioUrl);
      }
      try {
        masterEl.currentTime = startAtSec;
      } catch {
        // Seek applied on loadedmetadata if not yet buffered
        const targetBookUrl = normalized.masterAudioUrl;
        masterEl.onloadedmetadata = () => {
          if (masterEl.getAttribute("data-book-src") === targetBookUrl) {
            try {
              masterEl.currentTime = startAtSec;
            } catch {}
          }
        };
      }
      masterEl.volume = audioVolume;
      masterEl.play().catch(() => {
        // If browser autoplay blocks unmuted playback before gesture, virtualClockRef still drives visual highlighting
      });
    } else {
      if (masterEl) {
        masterEl.onloadedmetadata = null;
        masterEl.pause();
      }
      if (isMusicEnabled) {
        if (musicEl && normalized.backgroundMusicUrl) {
          ambientChamberScore.stop();
          if (musicEl.getAttribute("data-music-src") !== normalized.backgroundMusicUrl) {
            musicEl.src = normalized.backgroundMusicUrl;
            musicEl.setAttribute("data-music-src", normalized.backgroundMusicUrl);
          }
          musicEl.volume = computeMusicVolume(
            audioVolume,
            true,
            true,
            normalized.musicDuckVolume
          );
          musicEl.play().catch(() => {});
        } else {
          if (musicEl) musicEl.pause();
          ambientChamberScore.start(resolveScoreMoodForBookId(normalized.id), audioVolume);
        }
      } else {
        if (musicEl) musicEl.pause();
        ambientChamberScore.stop();
      }
    }

    setIsPlayingAudio(true);
  };

  // Master 80ms timeline loop: drives Opening Title Card -> 3D Page Turn & Pop-Up Unfold ->
  // 3-State Paragraph Highlighting -> Same-Scene Right-Page Folio Crossfades
  useEffect(() => {
    if (!isPlayingAudio || viewMode !== "reader") return;

    lastWallClockMsRef.current = typeof performance !== "undefined" ? performance.now() : Date.now();

    const intervalId = setInterval(() => {
      const pages = storybook.pages || [];
      const curPage = pages[currentPageIdxRef.current];
      // Continuation pages are driven by Web Speech utterance onend callbacks, not the opening MP4 clock
      if (curPage?.useSpeechNarration) {
        return;
      }

      const nowMs = typeof performance !== "undefined" ? performance.now() : Date.now();
      const dtSec = Math.min(0.25, Math.max(0, (nowMs - lastWallClockMsRef.current) / 1000));
      lastWallClockMsRef.current = nowMs;

      const masterEl = getMasterAudioEl();
      let tSec = virtualClockRef.current;

      if (
        pageUsesStudioAudio(storybook, curPage) &&
        masterEl &&
        !masterEl.paused &&
        !masterEl.ended &&
        Number.isFinite(masterEl.currentTime)
      ) {
        tSec = masterEl.currentTime;
        virtualClockRef.current = tSec;
      } else {
        tSec = virtualClockRef.current + dtSec;
        virtualClockRef.current = tSec;
      }

      setPlaybackTimeSec(tSec);

      const totalDur = storybook.totalDurationSeconds || 113.25;
      const titleTurnStartSec = Math.max(1.45, (storybook.titleCardEndSec ?? 2.6) - 0.4);

      // 1. Opening Title Card (0.0s .. 2.2s) -> Spine-Hinged Page Turn & Pop-Up Diorama Unfold
      if (tSec < titleTurnStartSec) {
        if (!showOpeningTitleCardRef.current) {
          showOpeningTitleCardRef.current = true;
          setShowOpeningTitleCard(true);
        }
        return;
      } else if (showOpeningTitleCardRef.current) {
        showOpeningTitleCardRef.current = false;
        setShowOpeningTitleCard(false);
        setIsPageTurning(true);
        setIsDioramaUnfolding(true);
        setTimeout(() => setIsPageTurning(false), 650);
        setTimeout(() => setIsDioramaUnfolding(false), 1350);
      }

      // 2. Determine active folio index `targetPageIdx` ONLY across pages that have real numeric `startSec`
      let targetPageIdx = 0;
      for (let pIdx = 0; pIdx < pages.length; pIdx++) {
        const p = pages[pIdx];
        if (p.useSpeechNarration || typeof p.startSec !== "number") {
          break;
        }
        if (tSec >= p.startSec) {
          targetPageIdx = pIdx;
        } else {
          break;
        }
      }

      if (targetPageIdx !== currentPageIdxRef.current) {
        const fromIdx = currentPageIdxRef.current;
        const direction = resolveFlipDirection(fromIdx, targetPageIdx);

        currentPageIdxRef.current = targetPageIdx;
        setCurrentPageIdx(targetPageIdx);
        setManualPlateIdx(null);

        if (direction) {
          // Physically turn the 3D double-sided flipbook leaf on every auto-narrated folio advance
          if (flipTimerRef.current) {
            clearTimeout(flipTimerRef.current);
          }
          setFlipState({ direction, fromIdx, toIdx: targetPageIdx });
          flipTimerRef.current = setTimeout(() => {
            setFlipState(null);
            flipTimerRef.current = null;
          }, FLIP_DURATION_MS);
        }
      }

      // 3. Determine active turn index `targetLineIdx` within `pages[targetPageIdx]`
      //    (-1 = pre-speech future_ink, 0..N-1 = active turn ink_rgb, 999 = post-speech past_ink)
      const fLines = pages[targetPageIdx]?.dialogueLines || [];
      let targetLineIdx = -1;

      if (fLines.length > 0) {
        const firstStart = fLines[0].startSec ?? 5.4;
        if (tSec >= firstStart) {
          let kActive = 0;
          for (let k = 0; k < fLines.length; k++) {
            if (tSec >= (fLines[k].startSec ?? 0)) {
              kActive = k;
            } else {
              break;
            }
          }
          const curTurn = fLines[kActive];
          if (kActive === fLines.length - 1 && tSec >= (curTurn.endSec ?? 99999)) {
            targetLineIdx = 999;
          } else {
            targetLineIdx = kActive;
          }
        }
      }

      if (targetLineIdx !== activeLineIdxRef.current) {
        activeLineIdxRef.current = targetLineIdx;
        setActiveLineIdx(targetLineIdx);

        // If this is a custom commissioned book without a single masterAudioUrl, speak the active turn
        if (
          !pageUsesStudioAudio(storybook, pages[targetPageIdx]) &&
          targetLineIdx >= 0 &&
          targetLineIdx < fLines.length
        ) {
          const turnKey = `${storybook.id}_${targetPageIdx}_${targetLineIdx}`;
          if (lastSpokenTurnKeyRef.current !== turnKey) {
            lastSpokenTurnKeyRef.current = turnKey;
            const line = fLines[targetLineIdx];
            if (line.audioDataUrl && masterEl) {
              masterEl.volume = audioVolume;
              masterEl.src = line.audioDataUrl;
              masterEl.play().catch(() => {});
            } else {
              speakDialogueLine(line);
            }
          }
        }
      }

      // 4. At the end of the studio opening recording, seamlessly continue into Chapter I continuation pages if loaded
      if (tSec >= totalDur) {
        const nextIdx = currentPageIdxRef.current + 1;
        if (nextIdx < pages.length && pages[nextIdx]?.useSpeechNarration) {
          clearFlipState();
          setFlipState({ direction: "next", fromIdx: currentPageIdxRef.current, toIdx: nextIdx });
          flipTimerRef.current = setTimeout(() => {
            setFlipState(null);
            flipTimerRef.current = null;
          }, FLIP_DURATION_MS);
          playSpeechPageFromLine(storybook, nextIdx, 0);
        } else {
          stopAllPlayback();
        }
      }
    }, 80);

    return () => clearInterval(intervalId);
  }, [isPlayingAudio, viewMode, storybook]);

  // Seek directly to a specific folio & turn (optional `autoPlay` lets silent reading turn pages calmly)
  const seekToFolioAndTurn = (
    pageIdx: number,
    lineIdx: number,
    options?: { skipTransition?: boolean; autoPlay?: boolean }
  ) => {
    const pages = storybook.pages || [];
    const safePageIdx = Math.max(0, Math.min(pageIdx, Math.max(0, pages.length - 1)));
    const targetPage = pages[safePageIdx] || pages[0];
    const lines = targetPage?.dialogueLines || [];
    const safeLineIdx = Math.max(0, Math.min(lineIdx, Math.max(0, lines.length - 1)));
    const targetLine = lines[safeLineIdx];
    const targetSec = targetLine?.startSec ?? targetPage?.startSec ?? 5.4;

    const prevSceneIdx = pages[currentPageIdx]?.sceneIdx ?? currentPageIdx;
    const nextSceneIdx = targetPage?.sceneIdx ?? safePageIdx;

    setShowOpeningTitleCard(false);
    showOpeningTitleCardRef.current = false;
    setManualPlateIdx(null);

    if (!options?.skipTransition && safePageIdx !== currentPageIdx) {
      if (prevSceneIdx === nextSceneIdx) {
        setIsRightFolioFading(true);
        setTimeout(() => setIsRightFolioFading(false), 450);
      } else {
        setIsPageTurning(true);
        setIsDioramaUnfolding(true);
        setTimeout(() => setIsPageTurning(false), 650);
        setTimeout(() => setIsDioramaUnfolding(false), 1350);
      }
    }

    currentPageIdxRef.current = safePageIdx;
    setCurrentPageIdx(safePageIdx);

    const isContinuation = Boolean(targetPage?.useSpeechNarration);
    const shouldPlay =
      options?.autoPlay !== undefined
        ? options.autoPlay
        : isContinuation
        ? isPlayingAudio
        : true;

    if (isContinuation) {
      const masterEl = getMasterAudioEl();
      if (masterEl) {
        masterEl.onloadedmetadata = null;
        masterEl.pause();
      }
      if (shouldPlay) {
        playSpeechPageFromLine(storybook, safePageIdx, safeLineIdx);
      } else {
        speechTokenRef.current += 1;
        if (typeof window !== "undefined" && "speechSynthesis" in window) {
          window.speechSynthesis.cancel();
        }
        activeLineIdxRef.current = -1;
        setActiveLineIdx(-1);
        setIsPlayingAudio(false);
      }
      return;
    }

    activeLineIdxRef.current = safeLineIdx;
    setActiveLineIdx(safeLineIdx);

    virtualClockRef.current = targetSec;
    lastWallClockMsRef.current = typeof performance !== "undefined" ? performance.now() : Date.now();
    setPlaybackTimeSec(targetSec);

    const masterEl = getMasterAudioEl();
    const musicEl = getMusicAudioEl();
    if (pageUsesStudioAudio(storybook, targetPage) && masterEl && storybook.masterAudioUrl) {
      speechTokenRef.current += 1;
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      if (musicEl) musicEl.pause();
      ambientChamberScore.stop();
      const currentSrc = masterEl.getAttribute("data-book-src") || "";
      if (currentSrc !== storybook.masterAudioUrl) {
        masterEl.src = storybook.masterAudioUrl;
        masterEl.setAttribute("data-book-src", storybook.masterAudioUrl);
      }
      masterEl.volume = audioVolume;
      try {
        masterEl.currentTime = targetSec;
      } catch {}
      masterEl.play().catch(() => {});
    } else {
      lastSpokenTurnKeyRef.current = `${storybook.id}_${safePageIdx}_${safeLineIdx}`;
      if (targetLine) {
        if (targetLine.audioDataUrl && masterEl) {
          masterEl.volume = audioVolume;
          masterEl.src = targetLine.audioDataUrl;
          masterEl.play().catch(() => {});
        } else {
          speakDialogueLine(targetLine);
        }
      }
      if (isMusicEnabled) {
        if (musicEl && storybook.backgroundMusicUrl) {
          ambientChamberScore.stop();
          musicEl.volume = computeMusicVolume(
            audioVolume,
            true,
            true,
            storybook.musicDuckVolume
          );
          musicEl.play().catch(() => {});
        } else {
          ambientChamberScore.start(resolveScoreMoodForBookId(storybook.id), audioVolume);
        }
      }
    }
    setIsPlayingAudio(true);
  };

  // Clear any active 3D flipbook leaf animation cleanly
  const clearFlipState = () => {
    if (flipTimerRef.current) {
      clearTimeout(flipTimerRef.current);
      flipTimerRef.current = null;
    }
    setFlipState(null);
  };

  // Flip physically to a target folio with a 3D double-sided spine-hinged paper leaf
  const flipToFolio = (targetIdx: number, lineIdx: number = 0) => {
    const totalPages = storybook.pages?.length || 0;
    if (showOpeningTitleCard) {
      clearFlipState();
      seekToFolioAndTurn(targetIdx, lineIdx, { skipTransition: true });
      return;
    }
    if (!shouldStartFlip(Boolean(flipState), currentPageIdx, targetIdx, totalPages)) {
      return;
    }
    const direction = resolveFlipDirection(currentPageIdx, targetIdx);
    if (!direction) return;

    const fromIdx = currentPageIdx;
    clearFlipState();
    setFlipState({ direction, fromIdx, toIdx: targetIdx });
    seekToFolioAndTurn(targetIdx, lineIdx, { skipTransition: true });

    flipTimerRef.current = setTimeout(() => {
      setFlipState(null);
      flipTimerRef.current = null;
    }, FLIP_DURATION_MS);
  };

  // Turn the leaf from the Title & Contents Folio directly into a bound volume AND auto-narrate!
  const handleOpenExistingBook = (book: Storybook, startFromTitleCard: boolean = true) => {
    clearFlipState();
    stopAllPlayback();
    const normalized = ensureBookTimeline(book);
    const savedPage = loadReadingProgress(normalized.id);
    setSavedProgressPageIdx(savedPage && savedPage > 0 ? savedPage : null);
    setStorybook(normalized);
    setCurrentPageIdx(0);
    setActiveLineIdx(-1);
    setManualPlateIdx(null);
    setIsPageTurning(true);
    setViewMode("reader");
    setTimeout(() => {
      setIsPageTurning(false);
    }, 650);

    const isDynamicGutenbergBook = Boolean(
      normalized.gutenbergId &&
        !normalized.isFullBookLoaded &&
        normalized.pages.length > 0 &&
        normalized.pages.every((p) => p.useSpeechNarration)
    );

    if (!isDynamicGutenbergBook) {
      // Automatically begin narrating the volume from t = 0.0s (Title Card -> Page Turn -> Highlighted Narration)
      startBookNarration(normalized, startFromTitleCard ? 0 : 5.4, startFromTitleCard);
    }

    // Lazily expand complete unabridged public-domain text (bundled classics or on-demand Gutendex/Gutenberg editions)
    if (!normalized.isFullBookLoaded) {
      const openingId = normalized.id;
      loadExpandedStorybook(normalized).then((expanded) => {
        if (!expanded.isFullBookLoaded) {
          if (isDynamicGutenbergBook) {
            setStatusNote(
              "Could not retrieve the full Project Gutenberg text right now. Please try again in a moment."
            );
          }
          return;
        }
        setLibrary((prev) =>
          prev.map((item) => (item.id === openingId ? expanded : item))
        );
        setStorybook((prev) =>
          prev.id === openingId ? expanded : prev
        );
      });
    }
  };

  // Turn back to the Title & Commission Folio
  const handleCloseBookToCover = () => {
    clearFlipState();
    stopAllPlayback();
    setShowOpeningTitleCard(false);
    setShowTitleCardModal(false);
    setIsPageTurning(true);
    setViewMode("cover");
    setTimeout(() => {
      setIsPageTurning(false);
    }, 650);
  };

  const handleOpenCommission = () => {
    setAddBookModalOpen(false);
    setShowExportModal(false);
    stopAllPlayback();
    setIsPageTurning(true);
    setViewMode("commission");
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
    setTimeout(() => {
      setIsPageTurning(false);
    }, 650);
  };

  const handleReturnHome = () => {
    if (isRunningAgent) {
      abortControllerRef.current?.abort();
    }
    setShowExportModal(false);
    setShowTitleCardModal(false);
    setShowAgentSpecModal(false);
    setAddBookModalOpen(false);
    clearFlipState();
    stopAllPlayback();
    setShowOpeningTitleCard(false);
    if (viewMode !== "cover") {
      setIsPageTurning(true);
      setViewMode("cover");
      setTimeout(() => {
        setIsPageTurning(false);
      }, 650);
    }
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleAddShelfBook = (input: AddShelfBookInput) => {
    const created = createShelfBook(input);
    setShelfBooks((prev) => {
      const alreadyExists = prev.some(
        (b) =>
          b.id === created.id ||
          (created.gutenbergId && b.gutenbergId === created.gutenbergId)
      );
      if (alreadyExists) return prev;
      return [created, ...prev];
    });
  };

  const handleAddAndReadShelfBook = (input: AddShelfBookInput) => {
    const created = createShelfBook(input);
    const existing = shelfBooks.find(
      (b) =>
        b.id === created.id ||
        (created.gutenbergId && b.gutenbergId === created.gutenbergId)
    );
    const targetShelfBook = existing || created;
    if (!existing) {
      setShelfBooks((prev) => {
        if (
          prev.some(
            (b) =>
              b.id === created.id ||
              (created.gutenbergId && b.gutenbergId === created.gutenbergId)
          )
        ) {
          return prev;
        }
        return [created, ...prev];
      });
    }
    setAddBookModalOpen(false);
    handleOpenShelfBook(targetShelfBook);
  };

  const handleUpdateShelfBook = (
    bookId: string,
    patch: Partial<Pick<ShelfBook, "status" | "rating" | "review">>
  ) => {
    setShelfBooks((prev) =>
      prev.map((b) => (b.id === bookId ? { ...b, ...patch } : b))
    );
  };

  const handleMoveShelfBook = (bookId: string, direction: -1 | 1) => {
    setShelfBooks((prev) => moveShelfBook(prev, bookId, direction));
  };

  const handleRemoveShelfBook = (bookId: string) => {
    setShelfBooks((prev) => prev.filter((b) => b.id !== bookId));
  };

  const handleOpenShelfBook = (book: ShelfBook) => {
    // Complete public-domain books load page by page from public/books/<id>/.
    openShelfBook(book, library)
      .then(({ storybook: target, titleCard }) => handleOpenExistingBook(target, titleCard))
      .catch((err) => {
        console.error(err);
        window.alert(`This book didn't open (पुस्तक नहीं खुली). Check your connection and try again.`);
      });
  };

  // Toggle Pause / Resume Narration
  const handleToggleNarration = () => {
    const masterEl = getMasterAudioEl();
    const musicEl = getMusicAudioEl();
    const curPage = storybook.pages?.[currentPageIdx];
    if (isPlayingAudio) {
      stopAllPlayback();
    } else if (curPage?.useSpeechNarration) {
      const resumeLineIdx =
        activeLineIdx >= 0 && activeLineIdx < (curPage.dialogueLines?.length || 0)
          ? activeLineIdx
          : 0;
      playSpeechPageFromLine(storybook, currentPageIdx, resumeLineIdx);
    } else {
      const resumeSec =
        playbackTimeSec >= (storybook.totalDurationSeconds || 113) - 1
          ? 0
          : playbackTimeSec;
      if (pageUsesStudioAudio(storybook, curPage) && masterEl && storybook.masterAudioUrl) {
        if (musicEl) musicEl.pause();
        ambientChamberScore.stop();
        const currentSrc = masterEl.getAttribute("data-book-src") || "";
        if (currentSrc !== storybook.masterAudioUrl) {
          masterEl.src = storybook.masterAudioUrl;
          masterEl.setAttribute("data-book-src", storybook.masterAudioUrl);
        }
        masterEl.volume = audioVolume;
        try {
          masterEl.currentTime = resumeSec;
        } catch {}
        masterEl.play().catch(() => {});
      } else {
        lastSpokenTurnKeyRef.current = "";
        const resumeLine =
          activeLineIdx >= 0 && activeLineIdx < (curPage?.dialogueLines?.length || 0)
            ? curPage?.dialogueLines?.[activeLineIdx]
            : curPage?.dialogueLines?.[0];
        if (resumeLine && !showOpeningTitleCard) {
          if (resumeLine.audioDataUrl && masterEl) {
            masterEl.volume = audioVolume;
            masterEl.src = resumeLine.audioDataUrl;
            masterEl.play().catch(() => {});
          } else {
            speakDialogueLine(resumeLine);
          }
        }
        if (isMusicEnabled) {
          if (musicEl && storybook.backgroundMusicUrl) {
            ambientChamberScore.stop();
            if (musicEl.getAttribute("data-music-src") !== storybook.backgroundMusicUrl) {
              musicEl.src = storybook.backgroundMusicUrl;
              musicEl.setAttribute("data-music-src", storybook.backgroundMusicUrl);
            }
            musicEl.volume = computeMusicVolume(
              audioVolume,
              true,
              true,
              storybook.musicDuckVolume
            );
            musicEl.play().catch(() => {});
          } else {
            ambientChamberScore.start(
              resolveScoreMoodForBookId(storybook.id),
              audioVolume * (storybook.musicDuckVolume ?? 0.18)
            );
          }
        }
      }
      virtualClockRef.current = resumeSec;
      lastWallClockMsRef.current = typeof performance !== "undefined" ? performance.now() : Date.now();
      setIsPlayingAudio(true);
    }
  };

  const handleToggleMusic = () => {
    setIsMusicEnabled((prev) => {
      const next = !prev;
      const musicEl = getMusicAudioEl();
      const curPage = storybook.pages?.[currentPageIdx];
      if (!next) {
        if (musicEl) musicEl.pause();
        ambientChamberScore.stop();
      } else if (!pageUsesStudioAudio(storybook, curPage)) {
        if (musicEl && storybook.backgroundMusicUrl) {
          ambientChamberScore.stop();
          if (musicEl.getAttribute("data-music-src") !== storybook.backgroundMusicUrl) {
            musicEl.src = storybook.backgroundMusicUrl;
            musicEl.setAttribute("data-music-src", storybook.backgroundMusicUrl);
          }
          musicEl.volume = computeMusicVolume(
            audioVolume,
            true,
            isPlayingAudio,
            storybook.musicDuckVolume
          );
          musicEl.play().catch(() => {});
        } else if (isPlayingAudio) {
          ambientChamberScore.start(
            resolveScoreMoodForBookId(storybook.id),
            audioVolume * (storybook.musicDuckVolume ?? 0.18)
          );
        }
      }
      return next;
    });
  };

  // Reset ambient cinema step cleanly whenever phrase or folio changes so phrase cues appear right away
  useEffect(() => {
    setCinemaStep(0);
    setManualPlateIdx(null);
  }, [currentPageIdx, activeLineIdx, storybook.id]);

  // Continuous internal cinema reel: smoothly dissolves through Diorama, Plate View, and Cast Sheet
  // so reading, listening, and watching feel like a living film even on longer phrases or pauses
  useEffect(() => {
    if (viewMode !== "reader" || showOpeningTitleCard || plates.length <= 1) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const reelId = setInterval(() => {
      setManualPlateIdx(null);
      setCinemaStep((prev) => (prev + 1) % plates.length);
    }, 5200);
    return () => clearInterval(reelId);
  }, [viewMode, showOpeningTitleCard, plates.length, currentPageIdx, activeLineIdx]);

  // Advance to the next plate in the folio's cinema reel on plate click
  const handleCyclePlate = () => {
    if (plates.length <= 1) return;
    setManualPlateIdx(null);
    setCinemaStep((prev) => (prev + 1) % plates.length);
  };

  // Commission a new Storybook via the Gemini Managed Agent (`antigravity-preview-09-2026` / `gemini-4-neon`)
  const handleCommissionStorybook = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isRunningAgent) return;
    stopAllPlayback();
    setAgentError(null);
    setAgentLogs([]);
    setActiveStageIdx(0);
    setActiveStageLabel("Booting Managed Agent Sandbox");

    setIsPageTurning(true);
    setViewMode("crafting");
    setIsRunningAgent(true);
    setTimeout(() => {
      setIsPageTurning(false);
    }, 650);

    const controller = new AbortController();
    abortControllerRef.current = controller;
    const sessionId = `session_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    try {
      const result = await runManagedAgentStorybook({
        prompt: commissionPrompt,
        paletteKey: selectedPaletteKey,
        visualStyle,
        pageCount: 3,
        narratorVoice,
        agentName,
        modelName,
        environmentId,
        previousInteractionId: interactionId,
        sessionId,
        signal: controller.signal,
        onLog: (entry) => {
          setAgentLogs((prev) => [...prev, entry]);
        },
        onStageChange: (stageIdx, stageLabel) => {
          setActiveStageIdx(stageIdx);
          setActiveStageLabel(stageLabel);
        },
        onCreated: (id, envId) => {
          setInteractionId(id);
          if (envId) setEnvironmentId(envId);
        },
      });

      const normalized = ensureBookTimeline(result.storybook);
      setStorybook(normalized);
      setLibrary((prev) => {
        const exists = prev.some((b) => b.id === normalized.id);
        return exists ? prev : [normalized, ...prev];
      });
      setCurrentPageIdx(0);
      setActiveLineIdx(-1);
      setManualPlateIdx(null);
      setIsRunningAgent(false);
      setIsPageTurning(true);
      setViewMode("reader");
      setTimeout(() => {
        setIsPageTurning(false);
      }, 650);

      // Automatically begin narrating the newly commissioned edition!
      startBookNarration(normalized, 0, true);
    } catch (err: any) {
      if (err?.name === "AbortError") {
        setIsRunningAgent(false);
        setViewMode("cover");
        return;
      }
      setAgentError(err?.message || "Failed to run Managed Agent");
      setIsRunningAgent(false);
    }
  };

  // Synthesize real Gemini Flash TTS WAV for the current Folio
  const handleSynthesizeFolioWav = async () => {
    if (isSynthesizingAudio) return;
    setIsSynthesizingAudio(true);
    setStatusNote("Synthesizing 24 kHz WAV via Gemini Flash TTS…");
    try {
      const wavDataUri = await synthesizeStudioPageAudio(
        dialogueLines,
        currentPage.narrativeText,
        narratorVoice
      );
      const masterEl = getMasterAudioEl();
      if (masterEl) {
        masterEl.src = wavDataUri;
        masterEl.setAttribute("data-book-src", wavDataUri);
        masterEl.play().catch(() => {});
      }
      setIsPlayingAudio(true);
      setStatusNote("Playing mastered 24 kHz Gemini TTS folio audio");
      setTimeout(() => setStatusNote(null), 4000);
    } catch {
      setStatusNote("Playing mastered multi-voice & Lyria 3.5 edition audio");
      handleToggleNarration();
      setTimeout(() => setStatusNote(null), 4000);
    } finally {
      setIsSynthesizingAudio(false);
    }
  };

  // Repaint current plate using `gemini-3.1-flash-lite-image`
  const handleRepaintCurrentPlate = async () => {
    if (isRegeneratingPlate) return;
    const targetBookId = storybook.id;
    const targetPageIdx = currentPageIdx;
    const targetPlateIdx = resolvedPlateIdx;
    setIsRegeneratingPlate(true);
    setStatusNote("Engraving 16:9 plate on #F6F2EA cream paper…");
    try {
      const newDataUrl = await generateStudioIllustration(
        currentPlate.illustrationPrompt,
        "16:9",
        storybook.visualStyle,
        "scene"
      );
      setStorybook((prev) => {
        if (prev.id !== targetBookId) return prev;
        const updatedPages = prev.pages.map((p, idx) => {
          if (idx !== targetPageIdx) return p;
          const updatedPlates = (p.plates || []).map((pl, pIdx) =>
            pIdx === targetPlateIdx ? { ...pl, imageUrl: newDataUrl } : pl
          );
          return {
            ...p,
            imageUrl: newDataUrl,
            plates: updatedPlates,
          };
        });
        return { ...prev, pages: updatedPages };
      });
      setStatusNote("Plate engraved on #F6F2EA archival paper");
      setTimeout(() => setStatusNote(null), 3500);
    } catch {
      setStatusNote("Set GEMINI_API_KEY in Colophon to engrave plates live");
      setTimeout(() => setStatusNote(null), 3500);
    } finally {
      setIsRegeneratingPlate(false);
    }
  };

  // Keyboard navigation in Reader mode (←/→/↑/↓ for turns & folios, Space for play/pause)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (viewMode !== "reader" || showTitleCardModal || showAgentSpecModal || showExportModal) return;
      if (
        document.activeElement?.tagName === "INPUT" ||
        document.activeElement?.tagName === "TEXTAREA" ||
        document.activeElement?.tagName === "SELECT"
      ) {
        return;
      }
      if (e.key === "ArrowDown" || e.key === "ArrowRight") {
        e.preventDefault();
        if (showOpeningTitleCard) {
          seekToFolioAndTurn(0, 0);
        } else if (activeLineIdx < dialogueLines.length - 1) {
          seekToFolioAndTurn(currentPageIdx, Math.max(0, activeLineIdx + 1));
        } else if (currentPageIdx < storybook.pages.length - 1) {
          flipToFolio(currentPageIdx + 1, 0);
        }
      } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
        e.preventDefault();
        if (activeLineIdx > 0 && activeLineIdx < 999) {
          seekToFolioAndTurn(currentPageIdx, activeLineIdx - 1);
        } else if (currentPageIdx > 0) {
          const prevLines = storybook.pages[currentPageIdx - 1]?.dialogueLines || [];
          flipToFolio(currentPageIdx - 1, Math.max(0, prevLines.length - 1));
        }
      } else if (e.key === " ") {
        e.preventDefault();
        handleToggleNarration();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    viewMode,
    activeLineIdx,
    currentPageIdx,
    dialogueLines.length,
    storybook,
    isPlayingAudio,
    flipState,
    showOpeningTitleCard,
    showTitleCardModal,
    showAgentSpecModal,
    showExportModal,
  ]);

  const formattedBookHeaderLeft = (
    storybook.bookHeaderLeft ||
    `BOOK ${storybook.roman || "I"}  ·  ${storybook.author.toUpperCase()}`
  ).replace(/\s*·\s*/g, "  ·  ");

  const latestLogs = agentLogs.slice(-6);

  const showGlobalHomeButton =
    viewMode !== "cover" ||
    isScrolledPastHero ||
    showExportModal ||
    showTitleCardModal ||
    showAgentSpecModal ||
    addBookModalOpen;

  return (
    <div style={paletteCssVars} className="archival-paper-surface">
      {showGlobalHomeButton && (
        <button
          type="button"
          onClick={handleReturnHome}
          aria-label="Back to Home"
          title="Return to Echoes in Ink Home"
          className={`echoes-home-fab ${
            viewMode !== "cover" ? "is-folio-mode" : "is-cover-scroll"
          }`}
        >
          <EchoesInInkMark
            size={18}
            inkColor="currentColor"
            accentColor="#e9aa00"
          />
          <span>← Home</span>
        </button>
      )}

      {/* ====================================================================
          STATE 1: OPEN-BOOK TITLE & COMMISSION FOLIO SPREAD (HOME PAGE)
          Uses the exact #F6F2EA cream paper, #D5CBB8 1px rules, and 52.917%
          spine geometry as the finished agent output (zero pills or boxes)
          ==================================================================== */}
      {viewMode === "cover" && (
        <div className="echoes-split-shell">
          <header className="echoes-split-topbar">
            <button
              type="button"
              onClick={() => {
                setCoverSettleSignal((n) => n + 1);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="stir-brand echoes-split-brand-btn"
              title="Settle ink and center Echoes in Ink"
            >
              <EchoesInInkMark
                size={26}
                inkColor="#0f2463"
                accentColor="#e9aa00"
              />
              <span className="stir-brand-name">Echoes in Ink</span>
            </button>

            <nav className="stir-nav" aria-label="Primary navigation">
              <button
                type="button"
                onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                className="stir-nav-link is-current"
              >
                Home
              </button>
              <button
                type="button"
                onClick={() =>
                  handleOpenExistingBook(INITIAL_SHOWCASE_STORYBOOK, true)
                }
                className="stir-nav-link"
              >
                Reader
              </button>
              <button
                type="button"
                onClick={handleOpenCommission}
                className="stir-nav-link"
              >
                Commission
              </button>
              <button
                type="button"
                onClick={() => setCreditsOpen(true)}
                className="stir-nav-link"
              >
                Credits
              </button>
            </nav>
            <CreditsPanel open={creditsOpen} onClose={() => setCreditsOpen(false)} />

            <div className="stir-topbar-actions">
              <button
                type="button"
                onClick={() => setAddBookModalOpen(true)}
                className="stir-add-btn"
              >
                + Add book
              </button>
            </div>
          </header>

          <main className="echoes-split-home">
            <div className="echoes-split-left">
              <FlockCoverPage
                bookCount={shelfBooks.length}
                settleSignal={coverSettleSignal}
                onOpenReader={() =>
                  handleOpenExistingBook(INITIAL_SHOWCASE_STORYBOOK, true)
                }
              />
            </div>

            <div className="echoes-split-right">
              <FutureBookshelf
                compact
                books={shelfBooks}
                addModalOpen={addBookModalOpen}
                addModalInitialTab={addModalInitialTab}
                onOpenAddModal={(tab) => {
                  setAddModalInitialTab(tab || "custom");
                  setAddBookModalOpen(true);
                }}
                onCloseAddModal={() => setAddBookModalOpen(false)}
                onAddBook={handleAddShelfBook}
                onAddAndReadBook={handleAddAndReadShelfBook}
                onUpdateBook={handleUpdateShelfBook}
                onMoveBook={handleMoveShelfBook}
                onRemoveBook={handleRemoveShelfBook}
                onOpenBookInReader={handleOpenShelfBook}
                onOpenCommission={handleOpenCommission}
                onOpenExport={() => setShowExportModal(true)}
              />
            </div>
          </main>
        </div>
      )}

      {/* ====================================================================
          STATE 1B: DEDICATED COMMISSION FOLIO SPREAD (BOOK VI + CONTENTS)
          ==================================================================== */}
      {viewMode === "commission" && (
        <div
          id="commission"
          className="austen-spread-viewport has-home-bar folio-commission-anchor"
        >
          <div
              className={`austen-open-book is-flipbook stack-left-1 stack-right-4 ${
                isPageTurning ? "folio-page-turning" : ""
              }`}
            >
              {/* ==============================================================
                  VERSO (LEFT PAGE): FINE-PRESS TITLE PAGE & TABLE OF CONTENTS
                  (Typography ladder from render_title_card in render_audiobook_video.py)
                  ============================================================== */}
              <div className="austen-left-page">
                <div className="austen-running-bar">
                  <span>ECHOES IN INK PRESS</span>
                  <span>MMXXVI</span>
                </div>

                <div className="folio-title-verso">
                  <div className="folio-title-block">
                    <div
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "10px",
                        fontFamily: "var(--font-cinzel)",
                        fontSize: "15px",
                        letterSpacing: "0.153em",
                        color: "var(--folio-accent)",
                        textTransform: "uppercase",
                        marginBottom: "12px",
                      }}
                    >
                      <EchoesInInkMark
                        size={24}
                        inkColor="var(--folio-ink)"
                        accentColor="#e9aa00"
                      />
                      <span>AN ILLUSTRATED AUDIOBOOK LIBRARY</span>
                    </div>

                    <h2
                      style={{
                        fontFamily: "var(--font-cormorant)",
                        fontSize: "clamp(42px, 3.6vw, 62px)",
                        fontWeight: 500,
                        color: "var(--folio-ink)",
                        margin: "0 0 12px 0",
                        lineHeight: 1.06,
                      }}
                    >
                      Echoes in Ink
                    </h2>

                    <div
                      style={{
                        fontFamily: "var(--font-cinzel)",
                        fontSize: "15px",
                        letterSpacing: "0.12em",
                        color: "var(--folio-muted)",
                        textTransform: "uppercase",
                        whiteSpace: "pre",
                      }}
                    >
                      ILLUSTRATED  ·  VOICED  ·  SCORED  ·  FLIPBOOK
                    </div>

                  {/* Fine-Press Diamond Rule (y=282 in render_title_card) */}
                  <div className="folio-diamond-rule">
                    <div className="folio-diamond-rule-line" />
                    <div className="folio-diamond-rule-gem" />
                    <div className="folio-diamond-rule-line" />
                  </div>

                  <div
                    style={{
                      fontFamily: "var(--font-garamond)",
                      fontStyle: "italic",
                      fontSize: "clamp(21px, 1.55vw, 27px)",
                      color: "var(--folio-ink)",
                    }}
                  >
                    Five volumes bound, and a sixth left blank for you
                  </div>
                </div>

                {/* Classic Typographic Table of Contents (replaces boxed cards) */}
                <div className="folio-contents-section">
                  <div
                    className="austen-turn-rubric"
                    style={{
                      color: "var(--folio-accent)",
                      marginBottom: "10px",
                    }}
                  >
                    CONTENTS — CLICK ANY VOLUME TO OPEN &amp; AUTO-NARRATE
                  </div>

                  <div className="folio-contents-list">
                    {library.map((book, idx) => (
                      <button
                        key={book.id}
                        type="button"
                        onClick={() => handleOpenExistingBook(book, true)}
                        className="folio-contents-row"
                      >
                        <span className="folio-contents-roman">
                          {book.roman || ROMAN_NUMERALS[idx] || "I"}
                        </span>
                        <span className="folio-contents-title">{book.title}</span>
                        <span className="folio-contents-leader" />
                        <span className="folio-contents-meta">
                          {book.author}, {book.year || "1813"}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="austen-footer-bar">
                <span>VOLUMES I – V</span>
                <span>THE CLASSIC LIBRARY</span>
              </div>
            </div>

            {/* ==============================================================
                RECTO (RIGHT PAGE): COMMISSION FOLIO ("BOOK VI")
                Mirrors the exact speaker band & 3-state literary body of Reader
                ============================================================== */}
            <div className="austen-right-page">
              <div className="austen-running-bar">
                <span>BOOK VI  ·  A NEW COMMISSION</span>
                <span>CHAPTER I</span>
              </div>

              <div className="austen-speaker-band">
                <div>
                  <span
                    className="austen-speaker-name"
                    style={{ color: "var(--folio-accent)" }}
                  >
                    THE AUTHOR
                  </span>
                  <span className="austen-speaker-role">
                    {"  —  Your Commission"}
                  </span>
                </div>
              </div>

              <form
                onSubmit={handleCommissionStorybook}
                className="austen-folio-body"
              >
                {/* Turn 1: Borderless Manuscript Inscription Surface */}
                <div className="austen-turn-block state-active">
                  <label
                    htmlFor="fairytale-prompt"
                    className="austen-turn-rubric"
                    style={{ display: "block", cursor: "pointer" }}
                  >
                    INSCRIPTION
                  </label>
                  <textarea
                    id="fairytale-prompt"
                    rows={3}
                    value={commissionPrompt}
                    onChange={(e) => setCommissionPrompt(e.target.value)}
                    placeholder="Inscribe a fairytale, characters, or literary chapter for the Gemini Managed Agent to illustrate, voice, and score…"
                    className="folio-manuscript-textarea"
                  />
                </div>

                {/* Turn 2: Continuous Italic Seed Run (zero pills, zero boxes) */}
                <div className="austen-turn-block state-past">
                  <div className="austen-turn-rubric">OR BEGIN WITH</div>
                  <p className="austen-turn-text" style={{ lineHeight: 1.5 }}>
                    {FAIRYTALE_COMMISSION_PROMPTS.map((item, idx) => {
                      const isSelected = commissionPrompt === item.prompt;
                      return (
                        <React.Fragment key={item.id}>
                          {idx > 0 && (
                            <span
                              style={{
                                color: "var(--folio-muted)",
                                fontStyle: "normal",
                              }}
                            >
                              {"  ·  "}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setCommissionPrompt(item.prompt);
                              setSelectedPaletteKey(item.paletteKey);
                            }}
                            className={`folio-seed-link ${
                              isSelected ? "is-selected" : ""
                            }`}
                          >
                            {item.title}
                          </button>
                        </React.Fragment>
                      );
                    })}
                  </p>
                </div>

                {/* Turn 3: Inline Colophon Sentence & Typographic Inscription Link */}
                <div className="austen-turn-block state-active">
                  <div className="austen-turn-rubric">EDITION COLOPHON</div>
                  <p
                    className="austen-turn-text"
                    style={{
                      fontStyle: "italic",
                      fontSize: "clamp(18px, 1.2vw, 21px)",
                      color: "var(--folio-muted)",
                    }}
                  >
                    Bound in{" "}
                    <select
                      aria-label="Edition palette"
                      value={selectedPaletteKey}
                      onChange={(e) => setSelectedPaletteKey(e.target.value)}
                      className="folio-inline-select"
                    >
                      {Object.entries(EDITION_PALETTES).map(([key, info]) => (
                        <option key={key} value={key}>
                          {info.label}
                        </option>
                      ))}
                    </select>
                    {"  ·  read by "}
                    <select
                      aria-label="Primary narrator voice"
                      value={narratorVoice}
                      onChange={(e) => setNarratorVoice(e.target.value)}
                      className="folio-inline-select"
                    >
                      {GEMINI_TTS_VOICES.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                    {"  ·  plates in "}
                    <select
                      aria-label="Illustration wash style"
                      value={visualStyle}
                      onChange={(e) => setVisualStyle(e.target.value)}
                      className="folio-inline-select"
                    >
                      {VISUAL_STYLE_PRESETS.map((preset) => (
                        <option key={preset.id} value={preset.value}>
                          {preset.label}
                        </option>
                      ))}
                    </select>
                    .
                  </p>

                  <div
                    style={{
                      display: "flex",
                      justifyContent: "flex-end",
                      marginTop: "18px",
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => handleCommissionStorybook()}
                      className="folio-commission-link"
                    >
                      COMMISSION THE EDITION &nbsp;&rarr;
                    </button>
                  </div>
                </div>
              </form>

              <div className="austen-footer-bar">
                <div
                  className="austen-progress-filament"
                  style={{ width: "33.3%" }}
                />
                <span>GEMINI MANAGED AGENT</span>
                <span>FOLIO VI.1</span>
              </div>
            </div>

            <FlipbookCornerCurl
              direction="next"
              hintText="Open"
              label="Open Volume I: Pride and Prejudice"
              onClick={() => handleOpenExistingBook(INITIAL_SHOWCASE_STORYBOOK, true)}
            />
          </div>

          {/* Subtle Outer Margin Line below the bottom rule */}
          <div className="austen-margin-bar">
            <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
              <button
                type="button"
                onClick={() => setShowExportModal(true)}
                className="austen-margin-link"
              >
                EXPORT STUDIO (EPUB3 · MP4)
              </button>
              <span>·</span>
              <button
                type="button"
                onClick={handleReturnHome}
                className="austen-margin-link"
              >
                &larr; BACK TO HOME
              </button>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
              <button
                type="button"
                onClick={() => handleOpenExistingBook(INITIAL_SHOWCASE_STORYBOOK, true)}
                className="austen-margin-link"
              >
                OPEN &amp; AUTO-NARRATE PRIDE AND PREJUDICE (1813) &rarr;
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          STATE 2: ILLUMINATOR'S OPEN FOLIO SPREAD WHILE MANAGED AGENT CRAFTS
          Uses the exact same two-page spread and 3-state paragraph ink
          ==================================================================== */}
      {viewMode === "crafting" && (
        <div className="austen-spread-viewport has-home-bar">
          <div
            className={`austen-open-book ${
              isPageTurning ? "folio-page-turning" : ""
            }`}
          >
            {/* LEFT PAGE: Matted 16:9 Stage Box being engraved */}
            <div className="austen-left-page">
              <div className="austen-running-bar">
                <span>BOOK VI  ·  GEMINI MANAGED AGENT</span>
                <span>MMXXVI</span>
              </div>

              <div className="austen-plate-mat">
                <div
                  className="austen-plate-stage"
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "24px 28px",
                    textAlign: "center",
                    overflow: "hidden",
                  }}
                >
                  <div>
                    <div
                      style={{
                        fontFamily: "var(--font-cinzel)",
                        fontSize: "12px",
                        letterSpacing: "0.153em",
                        color: "var(--folio-accent)",
                        textTransform: "uppercase",
                        marginBottom: "8px",
                      }}
                    >
                      {agentName.toUpperCase()}  ·  {modelName.toUpperCase()}
                    </div>

                    <div
                      style={{
                        fontFamily: "var(--font-garamond)",
                        fontStyle: "italic",
                        fontSize: "clamp(19px, 1.35vw, 23px)",
                        color: "var(--folio-ink)",
                        maxWidth: "560px",
                        lineHeight: 1.32,
                      }}
                    >
                      {activeStageLabel || "The plate is being engraved upon archival paper…"}
                    </div>

                    <div
                      className="folio-diamond-rule"
                      style={{ maxWidth: "240px", margin: "12px auto" }}
                    >
                      <div className="folio-diamond-rule-line" />
                      <div className="folio-diamond-rule-gem" />
                      <div className="folio-diamond-rule-line" />
                    </div>
                  </div>

                  <div
                    style={{
                      width: "100%",
                      textAlign: "left",
                      display: "flex",
                      flexDirection: "column",
                      gap: "5px",
                      borderTop: "1px solid var(--folio-rule)",
                      paddingTop: "10px",
                    }}
                  >
                    {latestLogs.map((log) => (
                      <div
                        key={log.id}
                        style={{
                          fontFamily: "var(--font-garamond)",
                          fontSize: "14px",
                          lineHeight: 1.28,
                          color: "var(--folio-ink)",
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        <span
                          style={{
                            fontFamily: "var(--font-cinzel)",
                            fontSize: "10.5px",
                            letterSpacing: "0.08em",
                            color: "var(--folio-accent)",
                            marginRight: "8px",
                          }}
                        >
                          {log.timestamp}
                        </span>
                        <span style={{ fontWeight: 500 }}>{log.title}</span>
                        {log.detail ? (
                          <span
                            style={{
                              fontStyle: "italic",
                              color: "var(--folio-muted)",
                            }}
                          >
                            {"  —  "}
                            {log.detail.replace(/\s+/g, " ").slice(0, 110)}
                          </span>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="austen-plate-caption-row">
                  <span className="austen-plate-number">
                    {environmentId
                      ? `ENV · ${environmentId.slice(0, 10).toUpperCase()}`
                      : "SANDBOX · LIVE"}
                  </span>
                  <span className="austen-plate-caption">
                    {interactionId
                      ? `Interaction ${interactionId.slice(0, 14)}…`
                      : "Streaming from /v1beta/interactions"}
                  </span>
                </div>
              </div>

              <div className="austen-footer-bar">
                <span>ILLUSTRATED AUDIOBOOK EDITION</span>
                <span>SANDBOX · GEMINI-API-CLI</span>
              </div>
            </div>

            {/* RIGHT PAGE: 5 Pipeline Stages as 3-State Literary Paragraphs */}
            <div className="austen-right-page">
              <div className="austen-running-bar">
                <span>A NEW COMMISSION</span>
                <span>CHAPTER I</span>
              </div>

              <div className="austen-speaker-band">
                <div>
                  <span
                    className="austen-speaker-name"
                    style={{ color: "var(--folio-accent)" }}
                  >
                    THE ILLUSTRATOR
                  </span>
                  <span className="austen-speaker-role">
                    {`  —  Stage ${ROMAN_NUMERALS[activeStageIdx] || "I"} of V`}
                  </span>
                </div>
              </div>

              <div className="austen-folio-body">
                {PIPELINE_STAGES.map((st) => {
                  const turnStateClass =
                    st.index === activeStageIdx
                      ? "state-active"
                      : st.index < activeStageIdx
                      ? "state-past"
                      : "state-future";
                  return (
                    <div
                      key={st.index}
                      className={`austen-turn-block ${turnStateClass}`}
                    >
                      <div className="austen-turn-rubric">{st.code}</div>
                      <p className="austen-turn-text">{st.title}</p>
                    </div>
                  );
                })}

                {agentError && (
                  <div className="austen-turn-block state-active">
                    <div
                      className="austen-turn-rubric"
                      style={{ color: "#9E332B" }}
                    >
                      SANDBOX NOTICE
                    </div>
                    <p
                      className="austen-turn-text"
                      style={{ color: "#9E332B", fontStyle: "italic" }}
                    >
                      {agentError}
                    </p>
                  </div>
                )}
              </div>

              <div className="austen-footer-bar">
                <div
                  className="austen-progress-filament"
                  style={{ width: `${((activeStageIdx + 1) / 5) * 100}%` }}
                />
                <span>SCENE I</span>
                <span>FOLIO VI.1</span>
              </div>
            </div>
          </div>

          <div className="austen-margin-bar">
            <span>
              {environmentId
                ? `SANDBOX ${environmentId.slice(0, 12)}`
                : "PROVISIONING SANDBOX CONTAINER"}
            </span>
            <button
              type="button"
              onClick={() => abortControllerRef.current?.abort()}
              className="austen-margin-link"
            >
              CLOSE THE BOOK &amp; CANCEL
            </button>
          </div>
        </div>
      )}

      {/* ====================================================================
          STATE 3: THE JANE AUSTEN TWO-PAGE OPEN FOLIO SPREAD (READER & PLAYER)
          Pixel-faithful to classic_novels_opening_chapters.mp4:
          - 0.0s .. 2.2s: Full-Frame Fine-Press Chapter Title Card with Character Sheet
          - 2.2s .. 5.4s: 3D Spine-Hinged Page Turn & Pop-Up Diorama Unfold (all turns in state-future)
          - 5.4s .. end: Real-Time Synchronized 3-State Paragraph Highlighting & Automatic Folio Crossfades
          ==================================================================== */}
      {viewMode === "reader" && (
        <div className="austen-spread-viewport has-home-bar">
          {showOpeningTitleCard ? (
            /* ================================================================
               STAGE A (0.0s .. 2.2s): FULL-FRAME CHAPTER TITLE CARD
               Matches render_title_card in render_audiobook_video.py
               ================================================================ */
            <div
              className="austen-opening-title-card"
              onClick={() => seekToFolioAndTurn(0, 0)}
              title={`Click to turn immediately to ${storybook.pages?.[0]?.folioLabel || "Folio I.1"}`}
            >
              <div className="austen-opening-title-inner">
                <div>
                  <div
                    style={{
                      fontFamily: "var(--font-cinzel)",
                      fontSize: "15px",
                      letterSpacing: "0.153em",
                      color: "var(--folio-accent)",
                      textTransform: "uppercase",
                      marginBottom: "10px",
                    }}
                  >
                    BOOK {storybook.roman || "I"} &nbsp;·&nbsp;{" "}
                    {storybook.genreFooterLeft || "REGENCY SOCIAL SATIRE"}
                  </div>

                  <h1
                    style={{
                      fontFamily: "var(--font-cormorant)",
                      fontSize: "clamp(46px, 4.1vw, 66px)",
                      fontWeight: 500,
                      color: "var(--folio-ink)",
                      margin: "0 0 8px 0",
                      lineHeight: 1.04,
                    }}
                  >
                    {storybook.title}
                  </h1>

                  <div
                    style={{
                      fontFamily: "var(--font-cinzel)",
                      fontSize: "16px",
                      letterSpacing: "0.12em",
                      color: "var(--folio-muted)",
                      textTransform: "uppercase",
                    }}
                  >
                    {storybook.author} &nbsp;·&nbsp; {storybook.year || "1813"}
                  </div>

                  <div
                    className="folio-diamond-rule"
                    style={{ maxWidth: "420px", margin: "16px auto" }}
                  >
                    <div className="folio-diamond-rule-line" />
                    <div className="folio-diamond-rule-gem" />
                    <div className="folio-diamond-rule-line" />
                  </div>

                  <div
                    style={{
                      fontFamily: "var(--font-garamond)",
                      fontStyle: "italic",
                      fontSize: "clamp(21px, 1.5vw, 25px)",
                      color: "var(--folio-ink)",
                    }}
                  >
                    {storybook.subtitle} &mdash;{" "}
                    {storybook.settingFooterRight || "Longbourn, Hertfordshire"}
                  </div>
                </div>

                {/* Matted 16:9 Character Reference Sheet Plate */}
                <div
                  style={{
                    backgroundColor: "var(--folio-card)",
                    border: "1px solid var(--folio-rule)",
                    padding: "14px 12px",
                    maxWidth: "740px",
                    width: "100%",
                    margin: "14px auto",
                  }}
                >
                  <div
                    style={{
                      aspectRatio: "16 / 9",
                      border: "1px solid var(--folio-rule)",
                      overflow: "hidden",
                      backgroundColor: "var(--folio-paper)",
                    }}
                  >
                    <img
                      src={
                        storybook.charSheetImageUrl ||
                        storybook.coverImageUrl ||
                        storybook.pages?.[0]?.imageUrl
                      }
                      alt={`${storybook.title} Character Reference Sheet`}
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "contain",
                        objectPosition: "center center",
                        backgroundColor: "var(--folio-paper)",
                        display: "block",
                      }}
                    />
                  </div>
                </div>

                <div>
                  <div
                    style={{
                      fontFamily: "var(--font-cinzel)",
                      fontSize: "13px",
                      letterSpacing: "0.129em",
                      color: "var(--folio-muted)",
                      textTransform: "uppercase",
                      marginBottom: "6px",
                    }}
                  >
                    {storybook.isFullBookLoaded
                      ? `COMPLETE EDITION  ·  ${storybook.totalChapters || chapterIndex.length} CHAPTERS  ·  ${storybook.pages.length.toLocaleString()} FOLIOS`
                      : storybook.masterAudioUrl
                      ? "ILLUSTRATED EDITION  ·  MULTI-VOICE CAST  ·  SCORED ACCOMPANIMENT"
                      : "ILLUSTRATED FOLIO  ·  VOICE & SCORE"}
                  </div>

                  <div
                    style={{
                      fontFamily: "var(--font-garamond)",
                      fontStyle: "italic",
                      fontSize: "19.5px",
                      color: "var(--folio-ink)",
                    }}
                  >
                    {storybook.characters
                      .map((c) => `${c.name} (${c.voiceName})`)
                      .join("   ·   ")}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* ================================================================
               STAGE B & C (2.2s .. end): TWO-PAGE OPEN FOLIO SPREAD
               Left Page: 3D Pop-Up Diorama Stage (unfolds on scene open, steady across same-scene folios)
               Right Page: 3-State Synchronized Literary Narration & Dialogue Turns
               ================================================================ */
            <div
              className={`austen-open-book is-flipbook stack-left-${stackWeights.leftEdges} stack-right-${stackWeights.rightEdges} ${
                isPageTurning ? "folio-page-turning" : ""
              } ${
                flipState
                  ? flipState.direction === "next"
                    ? "is-mobile-flipping-next"
                    : "is-mobile-flipping-prev"
                  : ""
              }`}
            >
              {/* ==============================================================
                  LEFT PAGE: VISUAL PLATE FOLIO
                  BOOK I · JANE AUSTEN | 1813
                  Matted 16:9 Stage: PLATE I OF III | Longbourn Morning Room
                  REGENCY SOCIAL SATIRE | LONGBOURN, HERTFORDSHIRE
                  ============================================================== */}
              <div className="austen-left-page">
                <div className="austen-running-bar">
                  <span>{formattedBookHeaderLeft}</span>
                  <span>{storybook.year || "1813"}</span>
                </div>

                {/* Expanded Full-Height Archival Stage Box (#EFE9DC Card Mat + #D5CBB8 1px Rule) */}
                <div className="austen-plate-mat">
                  <div
                    className={`austen-plate-stage ${
                      isDioramaUnfolding && !flipState ? "folio-diorama-unfolding" : ""
                    }`}
                    onClick={handleCyclePlate}
                    title="Living illustration reel — click anytime to advance to the next frame"
                  >
                    {leftPlates.map((plate, idx) => {
                      const imgSrc =
                        plate.imageDataUrl ||
                        plate.imageUrl ||
                        leftDisplayPage?.dioramaUrl ||
                        leftDisplayPage?.imageUrl ||
                        storybook.coverImageUrl;
                      const isActive = idx === leftDisplayActivePlateIdx;
                      return (
                        <img
                          key={`${storybook.id}-${leftDisplayPageIdx}-plate-${idx}`}
                          src={imgSrc}
                          referrerPolicy="no-referrer"
                          alt={plate.title || leftDisplayPage?.imageCaption}
                          aria-hidden={!isActive}
                          onError={(e) => {
                            if (leftPlates.length > 1) {
                              e.currentTarget.style.display = "none";
                            }
                          }}
                          className={`scene-plate-layer ${
                            plate.isArchivalScan
                              ? plate.blendMode === "normal"
                                ? "is-archival-scan is-archival-normal"
                                : "is-archival-scan"
                              : idx === 0
                                ? "is-diorama"
                                : ""
                          } ${
                            isActive ? `is-active ${leftCameraClass}` : "is-inactive"
                          }`}
                        />
                      );
                    })}
                    {!flipState && (
                      <div
                        key={`lantern-${leftDisplayPageIdx}-${activeLineIdx}-${leftDisplayActivePlateIdx}`}
                        className="scene-lantern-flash"
                        aria-hidden="true"
                      />
                    )}
                    <div className="scene-vignette-frame" aria-hidden="true" />
                  </div>

                  {/* Quiet Archival Caption Row inside Mat (zero buttons below the illustration) */}
                  <div className="austen-plate-caption-row">
                    <span className="austen-plate-number" style={{ whiteSpace: "nowrap", flexShrink: 0 }}>
                      {leftDisplayPlateLabel}
                    </span>
                    <span className="austen-plate-caption" style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {leftDisplayPlate?.sourceUrl ? (
                        <a
                          href={leftDisplayPlate.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="austen-plate-credit-link"
                          title={leftDisplayPlate.attribution || "Public-domain Wikimedia Commons artwork"}
                        >
                          {leftDisplayPlate.title || leftDisplayPage?.imageCaption} ·{" "}
                          {leftDisplayPlate.sourceUrl.includes("commons.wikimedia.org")
                            ? "Commons ↗"
                            : leftDisplayPlate.sourceUrl.includes("gutenberg.org")
                            ? "Gutenberg ↗"
                            : "Source ↗"}
                        </a>
                      ) : (
                        leftDisplayPlate?.title || leftDisplayPage?.imageCaption
                      )}
                      {plateCreditText(leftDisplayPlate) && (
                        <span className="austen-plate-licence"> · {plateCreditText(leftDisplayPlate)}</span>
                      )}
                    </span>
                  </div>
                </div>

                {/* Left Page Running Footer: REGENCY SOCIAL SATIRE | LONGBOURN, HERTFORDSHIRE */}
                <div className="austen-footer-bar">
                  <span>
                    {storybook.genreFooterLeft || "REGENCY SOCIAL SATIRE"}
                  </span>
                  <span>
                    {storybook.settingFooterRight || "LONGBOURN, HERTFORDSHIRE"}
                  </span>
                </div>
              </div>

              {/* ==============================================================
                  RIGHT PAGE: LITERARY NARRATION & DIALOGUE FOLIO
                  PRIDE AND PREJUDICE | CHAPTER I
                  NARRATOR — Literary Narration
                  3-State EB Garamond Paragraphs with Small-Caps Speaker Rubrics
                  SCENE I | FOLIO I.1
                  ============================================================== */}
              <div
                className={`austen-right-page ${
                  isRightFolioFading && !flipState ? "folio-right-page-fading" : ""
                }`}
              >
                <div className="austen-running-bar">
                  <span>{storybook.title.toUpperCase()}</span>
                  <span>{rightDisplayPage?.chapterTitle || "CHAPTER I"}</span>
                </div>

                {/* Active Speaker Subheader Band (between y=108 rule and y=166 rule) */}
                <div className="austen-speaker-band">
                  <div>
                    <span
                      className="austen-speaker-name"
                      style={{
                        color:
                          rightDisplayActiveLineIdx >= 0 &&
                          rightDisplayActiveLineIdx < 999 &&
                          rightDisplayActiveLine?.isDialogue
                            ? "var(--folio-accent)"
                            : "var(--folio-muted)",
                      }}
                    >
                      {rightDisplayActiveLineIdx >= 0 && rightDisplayActiveLineIdx < 999
                        ? rightDisplayActiveLine?.speakerLabel ||
                          rightDisplayActiveLine?.speaker?.toUpperCase() ||
                          (storybook.characters?.find((c) => /narrat/i.test(c.role) || /narrat/i.test(c.name))?.name?.toUpperCase() || "NARRATOR")
                        : storybook.characters?.find((c) => /narrat/i.test(c.role) || /narrat/i.test(c.name))?.name?.toUpperCase() || "NARRATOR"}
                    </span>
                    <span className="austen-speaker-role">
                      {"  —  "}
                      {rightDisplayActiveLineIdx >= 0 && rightDisplayActiveLineIdx < 999
                        ? rightDisplayActiveLine?.voiceRoleLabel ||
                          (rightDisplayActiveLine?.isDialogue
                            ? "Character Dialogue"
                            : "Literary Narration")
                        : "Literary Narration"}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={handleToggleNarration}
                    className={`austen-margin-link ${
                      isPlayingAudio ? "is-active" : ""
                    }`}
                    style={{ fontSize: "11px", whiteSpace: "nowrap", flexShrink: 0 }}
                    title="Toggle synchronized audiobook narration"
                  >
                    {rightDisplayPage?.useSpeechNarration
                      ? `PAGE ${rightDisplayPageIdx + 1} / ${storybook.pages.length}  ·  ${isPlayingAudio ? "PAUSE" : "LISTEN"}`
                      : `${formatTimecode(playbackTimeSec)} / ${formatTimecode(totalDurSec)}  ·  ${isPlayingAudio ? "PAUSE" : "LISTEN"}`}
                  </button>
                </div>

                {/* Right-Page Literary Body: 3-State Paragraph Ink Highlighting */}
                <div
                  className="austen-folio-body"
                  style={
                    fontScale !== 1
                      ? { fontSize: `calc(clamp(20px, 1.38vw, 26px) * ${fontScale})` }
                      : undefined
                  }
                >
                  {rightDisplayLines.map((line, idx) => {
                    const prevSpeaker =
                      idx > 0 ? rightDisplayLines[idx - 1]?.speaker : null;
                    const showRubric =
                      Boolean(line.isDialogue) &&
                      Boolean(line.speakerLabel) &&
                      line.speaker !== prevSpeaker;

                    // On continuation pages, keep prose crisp 100% ink when reading silently,
                    // and apply 3-state highlight only while audio narration is active.
                    const turnStateClass =
                      rightDisplayPage?.useSpeechNarration && !isPlayingAudio
                        ? "state-active"
                        : rightDisplayActiveLineIdx === -1
                        ? "state-future"
                        : rightDisplayActiveLineIdx === 999
                        ? "state-past"
                        : idx === rightDisplayActiveLineIdx
                        ? "state-active"
                        : idx < rightDisplayActiveLineIdx
                        ? "state-past"
                        : "state-future";

                    const showDropCap =
                      idx === 0 &&
                      !line.isDialogue &&
                      rightDisplayPage?.isChapterStart !== false;

                    return (
                      <div
                        key={idx}
                        onClick={() =>
                          seekToFolioAndTurn(rightDisplayPageIdx, idx, { autoPlay: true })
                        }
                        className={`austen-turn-block ${turnStateClass}`}
                        title="Click paragraph to read aloud from here"
                      >
                        {showRubric && (
                          <div className="austen-turn-rubric">
                            {line.speakerLabel || line.speaker.toUpperCase()}
                          </div>
                        )}
                        <p
                          className={`austen-turn-text ${
                            showDropCap ? "has-drop-cap" : ""
                          }`}
                        >
                          {line.text}
                        </p>
                      </div>
                    );
                  })}
                </div>

                {/* Right Page Running Footer with 2px Sage Reading Progress Filament: SCENE I | FOLIO I.1 */}
                <div className="austen-footer-bar">
                  <div
                    className="austen-progress-filament"
                    style={{
                      width: `${Math.min(100, Math.max(0, chapterProgress * 100))}%`,
                    }}
                  />
                  <span>{rightDisplayPage?.sceneLabel || "SCENE I"}</span>
                  <span
                    onClick={() =>
                      flipToFolio(
                        (currentPageIdx + 1) % storybook.pages.length,
                        0
                      )
                    }
                    style={{ cursor: "pointer" }}
                    title="Click to turn folio leaf"
                  >
                    {rightDisplayPage?.folioLabel ||
                      `FOLIO ${storybook.roman || "I"}.${rightDisplayPageIdx + 1}`}
                  </span>
                </div>
              </div>

              {/* Tactile Bottom-Corner Dog-Ear Page-Turn Controls */}
              <FlipbookCornerCurl
                direction="prev"
                hintText={flipTargets.canTurnPrev ? "Prev" : "Cover"}
                label={getFlipCornerLabel(
                  "prev",
                  flipTargets.prevIdx !== null
                    ? storybook.pages[flipTargets.prevIdx]?.folioLabel ||
                        `FOLIO ${storybook.roman || "I"}.${flipTargets.prevIdx + 1}`
                    : undefined,
                  !flipTargets.canTurnPrev
                )}
                onClick={() => {
                  if (flipTargets.canTurnPrev && flipTargets.prevIdx !== null) {
                    flipToFolio(flipTargets.prevIdx, 0);
                  } else {
                    handleCloseBookToCover();
                  }
                }}
              />

              <FlipbookCornerCurl
                direction="next"
                hintText="Next"
                disabled={!flipTargets.canTurnNext}
                label={getFlipCornerLabel(
                  "next",
                  flipTargets.nextIdx !== null
                    ? storybook.pages[flipTargets.nextIdx]?.folioLabel ||
                        `FOLIO ${storybook.roman || "I"}.${flipTargets.nextIdx + 1}`
                    : undefined
                )}
                onClick={() => {
                  if (flipTargets.canTurnNext && flipTargets.nextIdx !== null) {
                    flipToFolio(flipTargets.nextIdx, 0);
                  }
                }}
              />

              {/* True Double-Sided 3D Spine-Hinged Turning Leaf Overlay */}
              {flipState &&
                storybook.pages[flipState.fromIdx] &&
                storybook.pages[flipState.toIdx] && (
                  <FlipbookTurningLeaf
                    direction={flipState.direction}
                    storybook={storybook}
                    fromPage={storybook.pages[flipState.fromIdx]}
                    toPage={storybook.pages[flipState.toIdx]}
                    fromPageIdx={flipState.fromIdx}
                    toPageIdx={flipState.toIdx}
                  />
                )}
            </div>
          )}

          {/* Ghosted Outer Margin Line (below the y=1024 rule — zero borders or pills) */}
          <div className="austen-margin-bar">
            <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
              <button
                type="button"
                onClick={handleCloseBookToCover}
                className="austen-margin-link"
                style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
              >
                <EchoesInInkMark
                  size={15}
                  inkColor="currentColor"
                  accentColor="#e9aa00"
                />
                <span>&larr; ECHOES IN INK · SHELF</span>
              </button>
              <span>·</span>
              <button
                type="button"
                onClick={handleToggleNarration}
                className={`austen-margin-link ${
                  isPlayingAudio ? "is-active" : ""
                }`}
              >
                {isPlayingAudio ? "PAUSE NARRATION" : "RESUME NARRATION"}
              </button>
              <span>·</span>
              <button
                type="button"
                onClick={handleToggleMusic}
                className={`austen-margin-link ${
                  isMusicEnabled ? "is-active" : ""
                }`}
                aria-pressed={isMusicEnabled}
                title={
                  storybook.musicAttribution
                    ? `${storybook.musicAttribution} (automatically ducks to ${Math.round((storybook.musicDuckVolume ?? 0.18) * 100)}% during narration)`
                    : storybook.masterAudioUrl
                    ? "Score is mixed into the master opening recording"
                    : "Toggle background chamber score"
                }
              >
                {isMusicEnabled ? "MUSIC ON" : "MUSIC OFF"}
              </button>
              <PageNarrationButton
                pages={activeBookPages}
                pageIdx={currentPageIdx}
                narrationCredit={storybook.narrationCredit}
                volume={audioVolume}
                onBeforePlay={stopAllPlayback}
                onTurnTo={(idx) => flipToFolio(idx)}
              />
              {(() => {
                // CC BY music must be credited where readers can see it (licence clean-up, Dec 26).
                const credit = storybook.backgroundMusicUrl ? musicCredit(storybook.musicAttribution) : null;
                if (!credit) return null;
                return (
                  <>
                    <span>·</span>
                    {credit.licenseUrl ? (
                      <a
                        className="austen-music-credit"
                        href={credit.licenseUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-testid="music-credit"
                      >
                        {credit.text}
                      </a>
                    ) : (
                      <span className="austen-music-credit" data-testid="music-credit">{credit.text}</span>
                    )}
                  </>
                );
              })()}
              <label className="austen-volume-control" title="Adjust narration & music volume">
                <span className="austen-volume-label">VOL</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={audioVolume}
                  onChange={(e) => setAudioVolume(Number(e.target.value))}
                  aria-label="Narration and music volume"
                  className="austen-volume-slider"
                />
              </label>
              <span>·</span>
              <span className="austen-font-scale-controls" aria-label="Text size">
                <button
                  type="button"
                  onClick={() => setFontScale((s) => Math.max(0.85, Number((s - 0.05).toFixed(2))))}
                  disabled={fontScale <= 0.85}
                  className="austen-margin-link"
                  aria-label="Decrease text size"
                  title="Decrease reading text size"
                >
                  A−
                </button>
                <button
                  type="button"
                  onClick={() => setFontScale((s) => Math.min(1.3, Number((s + 0.05).toFixed(2))))}
                  disabled={fontScale >= 1.3}
                  className="austen-margin-link"
                  aria-label="Increase text size"
                  title="Increase reading text size"
                >
                  A+
                </button>
              </span>
              <span>·</span>
              <button
                type="button"
                onClick={() => startBookNarration(storybook, 0, true)}
                className="austen-margin-link"
              >
                REPLAY FROM TITLE
              </button>
              <span>·</span>
              <button
                type="button"
                onClick={handleSynthesizeFolioWav}
                disabled={isSynthesizingAudio}
                className="austen-margin-link"
              >
                {isSynthesizingAudio ? "SYNTHESIZING…" : "LIVE TTS WAV"}
              </button>
              <span>·</span>
              <button
                type="button"
                onClick={handleCyclePlate}
                className="austen-margin-link"
              >
                CYCLE PLATE ({resolvedPlateIdx + 1}/{plates.length})
              </button>
              <span>·</span>
              <button
                type="button"
                onClick={handleRepaintCurrentPlate}
                disabled={isRegeneratingPlate}
                className="austen-margin-link"
              >
                {isRegeneratingPlate ? "ENGRAVING…" : "ENGRAVE PLATE"}
              </button>
              {statusNote && (
                <>
                  <span>·</span>
                  <span
                    style={{
                      fontFamily: "var(--font-garamond)",
                      fontStyle: "italic",
                      textTransform: "none",
                      letterSpacing: "normal",
                      fontSize: "14px",
                      color: "var(--folio-accent)",
                    }}
                  >
                    {statusNote}
                  </span>
                </>
              )}
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
              <button
                type="button"
                onClick={() =>
                  currentPageIdx > 0 && flipToFolio(currentPageIdx - 1, 0)
                }
                disabled={currentPageIdx === 0 && !showOpeningTitleCard}
                className="austen-margin-link"
              >
                &lsaquo; PREV FOLIO
              </button>
              <span>
                {isFullEdition ? (
                  <span className="austen-fullbook-nav">
                    <label className="austen-chapter-label" title="Jump to any chapter">
                      <select
                        aria-label="Jump to chapter"
                        className="austen-chapter-select"
                        value={
                          chapterIndex.find(
                            (entry) =>
                              currentPageIdx >= entry.startPageIdx &&
                              currentPageIdx < entry.startPageIdx + entry.pageCount
                          )?.startPageIdx ?? 0
                        }
                        onChange={(e) => {
                          const targetIdx = Number(e.target.value);
                          if (Number.isFinite(targetIdx)) {
                            flipToFolio(targetIdx, 0);
                          }
                        }}
                      >
                        {chapterIndex.map((entry) => (
                          <option key={entry.chapterTitle} value={entry.startPageIdx}>
                            {entry.chapterTitle} (p. {entry.startPageIdx + 1})
                          </option>
                        ))}
                      </select>
                    </label>
                    <span>·</span>
                    <form
                      className="austen-page-jump-form"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const parsed = Number.parseInt(pageJumpDraft, 10);
                        if (Number.isFinite(parsed)) {
                          const target = Math.max(
                            0,
                            Math.min(storybook.pages.length - 1, parsed - 1)
                          );
                          flipToFolio(target, 0);
                        } else {
                          setPageJumpDraft(String(currentPageIdx + 1));
                        }
                      }}
                    >
                      <span>PAGE</span>
                      <input
                        type="number"
                        min={1}
                        max={storybook.pages.length}
                        value={pageJumpDraft}
                        onChange={(e) => setPageJumpDraft(e.target.value)}
                        onBlur={() => {
                          const parsed = Number.parseInt(pageJumpDraft, 10);
                          if (Number.isFinite(parsed)) {
                            const target = Math.max(
                              0,
                              Math.min(storybook.pages.length - 1, parsed - 1)
                            );
                            if (target !== currentPageIdx) {
                              flipToFolio(target, 0);
                            }
                          } else {
                            setPageJumpDraft(String(currentPageIdx + 1));
                          }
                        }}
                        aria-label="Go to page number"
                        className="austen-page-jump-input"
                      />
                      <span>/ {storybook.pages.length}</span>
                    </form>
                    {savedProgressPageIdx !== null &&
                      savedProgressPageIdx > 0 &&
                      savedProgressPageIdx < storybook.pages.length &&
                      savedProgressPageIdx !== currentPageIdx && (
                        <>
                          <span>·</span>
                          <button
                            type="button"
                            onClick={() => {
                              const target = savedProgressPageIdx;
                              setSavedProgressPageIdx(null);
                              flipToFolio(target, 0);
                            }}
                            className="austen-margin-link is-active"
                          >
                            RESUME P.{savedProgressPageIdx + 1}
                          </button>
                        </>
                      )}
                  </span>
                ) : (
                  storybook.pages.map((p, pIdx) => (
                    <React.Fragment key={p.pageNumber}>
                      {pIdx > 0 && " · "}
                      <button
                        type="button"
                        onClick={() => flipToFolio(pIdx, 0)}
                        className={`austen-margin-link ${
                          pIdx === currentPageIdx && !showOpeningTitleCard
                            ? "is-active"
                            : ""
                        }`}
                      >
                        {`${storybook.roman || "I"}.${pIdx + 1}`}
                      </button>
                    </React.Fragment>
                  ))
                )}
              </span>
              <button
                type="button"
                onClick={() =>
                  currentPageIdx < storybook.pages.length - 1 &&
                  flipToFolio(currentPageIdx + 1, 0)
                }
                disabled={currentPageIdx >= storybook.pages.length - 1}
                className="austen-margin-link"
              >
                NEXT FOLIO &rsaquo;
              </button>
              <span>·</span>
              <button
                type="button"
                onClick={() => setShowExportModal(true)}
                className="austen-margin-link is-active"
              >
                EXPORT STUDIO
              </button>
              <span>·</span>
              <button
                type="button"
                onClick={() => setShowTitleCardModal(true)}
                className="austen-margin-link"
              >
                TITLE LEAF
              </button>
              <span>·</span>
              <button
                type="button"
                onClick={() => setShowAgentSpecModal(true)}
                className="austen-margin-link"
              >
                COLOPHON
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          LEAF OVERLAY 1: FINE-PRESS CHAPTER TITLE CARD & CHARACTER SHEET
          (Matches 01_pride_and_prejudice_preview_title.png / render_title_card)
          ==================================================================== */}
      {showTitleCardModal && (
        <div
          className="folio-modal-backdrop"
          onClick={() => setShowTitleCardModal(false)}
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(30, 27, 24, 0.35)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "24px",
            zIndex: 50,
          }}
        >
          <div
            className="folio-modal-card"
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: "var(--folio-paper)",
              border: "1px solid var(--folio-rule)",
              padding: "6px",
              maxWidth: "1020px",
              width: "100%",
            }}
          >
            <div
              className="folio-modal-inner"
              style={{
                border: "1px solid var(--folio-rule)",
                padding: "28px 36px",
                textAlign: "center",
                position: "relative",
              }}
            >
              <button
                type="button"
                onClick={() => setShowTitleCardModal(false)}
                className="austen-margin-link"
                style={{
                  position: "absolute",
                  top: "16px",
                  right: "20px",
                }}
              >
                CLOSE &times;
              </button>

              <div
                style={{
                  fontFamily: "var(--font-cinzel)",
                  fontSize: "14px",
                  letterSpacing: "0.153em",
                  color: "var(--folio-accent)",
                  textTransform: "uppercase",
                  marginBottom: "8px",
                }}
              >
                BOOK {storybook.roman || "I"} &nbsp;·&nbsp;{" "}
                {storybook.genreFooterLeft || "REGENCY SOCIAL SATIRE"}
              </div>

              <h2
                style={{
                  fontFamily: "var(--font-cormorant)",
                  fontSize: "52px",
                  fontWeight: 500,
                  color: "var(--folio-ink)",
                  margin: "0 0 8px 0",
                }}
              >
                {storybook.title}
              </h2>

              <div
                style={{
                  fontFamily: "var(--font-cinzel)",
                  fontSize: "15px",
                  letterSpacing: "0.12em",
                  color: "var(--folio-muted)",
                  textTransform: "uppercase",
                }}
              >
                {storybook.author} &nbsp;·&nbsp; {storybook.year || "1813"}
              </div>

              <div className="folio-diamond-rule" style={{ maxWidth: "360px" }}>
                <div className="folio-diamond-rule-line" />
                <div className="folio-diamond-rule-gem" />
                <div className="folio-diamond-rule-line" />
              </div>

              <div
                style={{
                  fontFamily: "var(--font-garamond)",
                  fontStyle: "italic",
                  fontSize: "22px",
                  color: "var(--folio-ink)",
                  marginBottom: "18px",
                }}
              >
                {storybook.subtitle} &mdash;{" "}
                {storybook.settingFooterRight || "Longbourn, Hertfordshire"}
              </div>

              {/* Matted 16:9 Character Reference Sheet Plate */}
              <div
                style={{
                  backgroundColor: "var(--folio-card)",
                  border: "1px solid var(--folio-rule)",
                  padding: "14px 12px",
                  maxWidth: "680px",
                  margin: "0 auto 18px",
                }}
              >
                <div
                  style={{
                    aspectRatio: "16 / 9",
                    border: "1px solid var(--folio-rule)",
                    overflow: "hidden",
                    backgroundColor: "var(--folio-paper)",
                  }}
                >
                  <img
                    src={
                      storybook.charSheetImageUrl ||
                      storybook.coverImageUrl ||
                      storybook.pages?.[0]?.imageUrl
                    }
                    alt={`${storybook.title} Character Reference Sheet`}
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                      display: "block",
                    }}
                  />
                </div>
              </div>

              <div
                style={{
                  fontFamily: "var(--font-cinzel)",
                  fontSize: "12px",
                  letterSpacing: "0.129em",
                  color: "var(--folio-muted)",
                  textTransform: "uppercase",
                  marginBottom: "6px",
                }}
              >
                ILLUSTRATED EDITION &nbsp;·&nbsp; GEMINI FLASH TTS CAST &nbsp;·&nbsp; LYRIA 3.5 SCORE
              </div>

              <div
                style={{
                  fontFamily: "var(--font-garamond)",
                  fontStyle: "italic",
                  fontSize: "18.5px",
                  color: "var(--folio-ink)",
                }}
              >
                {storybook.characters
                  .map((c) => `${c.name} (${c.voiceName})`)
                  .join("   ·   ")}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          LEAF OVERLAY 2: EDITION COLOPHON & MANAGED AGENT CONFIGURATION
          ==================================================================== */}
      {showAgentSpecModal && (
        <div
          className="folio-modal-backdrop"
          onClick={() => setShowAgentSpecModal(false)}
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(30, 27, 24, 0.35)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "24px",
            zIndex: 50,
          }}
        >
          <div
            className="folio-modal-sheet"
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: "var(--folio-paper)",
              border: "1px solid var(--folio-rule)",
              padding: "24px 32px",
              maxWidth: "860px",
              width: "100%",
              maxHeight: "88vh",
              overflowY: "auto",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "baseline",
                borderBottom: "1px solid var(--folio-rule)",
                paddingBottom: "12px",
                marginBottom: "18px",
              }}
            >
              <div>
                <div
                  style={{
                    fontFamily: "var(--font-cinzel)",
                    fontSize: "12px",
                    letterSpacing: "0.129em",
                    color: "var(--folio-accent)",
                  }}
                >
                  COLOPHON &amp; GEMINI MANAGED AGENT ARCHITECTURE
                </div>
                <h3
                  style={{
                    fontFamily: "var(--font-cormorant)",
                    fontSize: "28px",
                    fontWeight: 500,
                    margin: "4px 0 0",
                  }}
                >
                  {agentName} ({modelName}) + classic-audiobooks Pipeline
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setShowAgentSpecModal(false)}
                className="austen-margin-link"
              >
                CLOSE &times;
              </button>
            </div>

            <div
              className="folio-colophon-grid"
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr 1fr",
                gap: "16px",
                marginBottom: "18px",
              }}
            >
              <div>
                <label
                  style={{
                    display: "block",
                    fontFamily: "var(--font-cinzel)",
                    fontSize: "11px",
                    letterSpacing: "0.114em",
                    color: "var(--folio-muted)",
                    marginBottom: "4px",
                  }}
                >
                  MANAGED AGENT ID
                </label>
                <input
                  type="text"
                  value={agentName}
                  onChange={(e) => setAgentName(e.target.value)}
                  style={{
                    width: "100%",
                    backgroundColor: "transparent",
                    border: "none",
                    borderBottom: "1px solid var(--folio-rule)",
                    padding: "6px 2px",
                    fontFamily: "var(--font-mono)",
                    fontSize: "12px",
                    color: "var(--folio-ink)",
                    outline: "none",
                  }}
                />
              </div>
              <div>
                <label
                  style={{
                    display: "block",
                    fontFamily: "var(--font-cinzel)",
                    fontSize: "11px",
                    letterSpacing: "0.114em",
                    color: "var(--folio-muted)",
                    marginBottom: "4px",
                  }}
                >
                  AGENT MODEL (Neon)
                </label>
                <input
                  type="text"
                  value={modelName}
                  onChange={(e) => setModelName(e.target.value)}
                  style={{
                    width: "100%",
                    backgroundColor: "transparent",
                    border: "none",
                    borderBottom: "1px solid var(--folio-rule)",
                    padding: "6px 2px",
                    fontFamily: "var(--font-mono)",
                    fontSize: "12px",
                    color: "var(--folio-ink)",
                    outline: "none",
                  }}
                />
              </div>
              <div>
                <label
                  style={{
                    display: "block",
                    fontFamily: "var(--font-cinzel)",
                    fontSize: "11px",
                    letterSpacing: "0.114em",
                    color: "var(--folio-muted)",
                    marginBottom: "4px",
                  }}
                >
                  CREDENTIAL &amp; SANDBOX ISOLATION
                </label>
                <div
                  style={{
                    width: "100%",
                    borderBottom: "1px solid var(--folio-rule)",
                    padding: "6px 2px",
                    fontFamily: "var(--font-mono)",
                    fontSize: "11.5px",
                    color: "var(--folio-muted)",
                  }}
                >
                  Server-side only (sandbox network disabled)
                </div>
              </div>
            </div>

            <div style={{ marginBottom: "14px" }}>
              <div
                style={{
                  fontFamily: "var(--font-cinzel)",
                  fontSize: "11px",
                  letterSpacing: "0.114em",
                  color: "var(--folio-muted)",
                  marginBottom: "6px",
                }}
              >
                GEMINI-API-CLI BOOTSTRAP COMMAND IN SANDBOX
              </div>
              <pre
                style={{
                  backgroundColor: "var(--folio-card)",
                  border: "1px solid var(--folio-rule)",
                  padding: "10px 12px",
                  fontFamily: "var(--font-mono)",
                  fontSize: "11.5px",
                  color: "var(--folio-muted)",
                  overflowX: "auto",
                  margin: 0,
                }}
              >
                {GEMINI_API_CLI_INSTALL_CMD}
              </pre>
            </div>

            <div>
              <div
                style={{
                  fontFamily: "var(--font-cinzel)",
                  fontSize: "11px",
                  letterSpacing: "0.114em",
                  color: "var(--folio-muted)",
                  marginBottom: "6px",
                }}
              >
                MOUNTED /.AGENTS/AGENTS.MD &amp; CLASSIC-AUDIOBOOKS SCRIPTS
              </div>
              <pre
                style={{
                  backgroundColor: "var(--folio-card)",
                  border: "1px solid var(--folio-rule)",
                  padding: "12px",
                  fontFamily: "var(--font-mono)",
                  fontSize: "11.5px",
                  color: "var(--folio-muted)",
                  whiteSpace: "pre-wrap",
                  maxHeight: "280px",
                  overflowY: "auto",
                  margin: 0,
                }}
              >
                {AGENTS_MD_CONTENT}
              </pre>
            </div>
          </div>
        </div>
      )}

      <ExportStudioModal
        isOpen={showExportModal}
        onClose={() => setShowExportModal(false)}
        storybook={storybook}
        availableBooks={
          viewMode === "cover" || viewMode === "commission"
            ? library
            : undefined
        }
        onSelectBook={(book) => setStorybook(ensureBookTimeline(book))}
      />
    </div>
  );
}
