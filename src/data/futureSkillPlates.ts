import type { StorybookPalette } from "../types";

export interface FutureSkillArtworkSet {
  charSheetImageUrl: string;
  scene1Url: string;
  scene2Url: string;
  scene3Url: string;
}

type PlateVariant = "char-sheet" | "scene-1" | "scene-2" | "scene-3";

function escapeXml(text: string): string {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function getMotifSvg(
  bookId: string,
  variant: PlateVariant,
  palette: StorybookPalette
): string {
  const { paper, card, ink, muted, accent, rule } = palette;
  const id = (bookId || "").toLowerCase();

  // Shared fine-press archival base wash & center spine fold hint
  const wash = `
    <ellipse cx="448" cy="408" rx="310" ry="26" fill="${card}" opacity="0.9"/>
    <ellipse cx="448" cy="408" rx="220" ry="14" fill="${accent}" fill-opacity="0.09"/>
  `;

  if (variant === "char-sheet") {
    // Dedicated three-column fine-press cast & instruments sheet matching the classic editions
    return `
      ${wash}
      <line x1="298" y1="74" x2="298" y2="390" stroke="${rule}" stroke-dasharray="4 5" stroke-width="1"/>
      <line x1="598" y1="74" x2="598" y2="390" stroke="${rule}" stroke-dasharray="4 5" stroke-width="1"/>

      <!-- Left Study: Narrator Figure -->
      <g transform="translate(118, 98)">
        <ellipse cx="64" cy="292" rx="46" ry="8" fill="${rule}" opacity="0.55"/>
        <path d="M38,94 L90,94 L106,256 L22,256 Z" fill="${accent}" fill-opacity="0.22" stroke="${ink}" stroke-width="1.6"/>
        <path d="M48,94 L80,94 L84,186 L44,186 Z" fill="${card}" stroke="${ink}" stroke-width="1.3"/>
        <circle cx="64" cy="54" r="24" fill="${paper}" stroke="${ink}" stroke-width="1.6"/>
        <path d="M44,44 Q64,22 86,44" fill="none" stroke="${ink}" stroke-width="1.8"/>
        <circle cx="72" cy="52" r="1.9" fill="${ink}"/>
        <path d="M88,128 L122,148 L128,132" fill="none" stroke="${ink}" stroke-width="1.7"/>
        <rect x="116" y="108" width="28" height="22" rx="2" transform="rotate(-10 116 108)" fill="${paper}" stroke="${ink}" stroke-width="1.4"/>
        <text x="64" y="318" text-anchor="middle" font-family="Georgia, serif" font-size="11" letter-spacing="2" fill="${muted}">NARRATOR</text>
      </g>

      <!-- Center Study: Primary Instrument Emblem for this Volume -->
      <g transform="translate(348, 88)">
        <circle cx="100" cy="146" r="96" fill="${card}" fill-opacity="0.55" stroke="${accent}" stroke-width="1.5"/>
        <circle cx="100" cy="146" r="82" fill="none" stroke="${rule}" stroke-width="1"/>
        ${
          id.includes("ai-literacy")
            ? `
              <circle cx="100" cy="146" r="56" fill="none" stroke="${ink}" stroke-width="1.4"/>
              <circle cx="100" cy="146" r="34" fill="${accent}" fill-opacity="0.16" stroke="${accent}" stroke-width="1.4"/>
              <line x1="100" y1="74" x2="100" y2="218" stroke="${ink}" stroke-width="1.2"/>
              <line x1="28" y1="146" x2="172" y2="146" stroke="${ink}" stroke-width="1.2"/>
              <line x1="56" y1="102" x2="144" y2="190" stroke="${accent}" stroke-width="1.3"/>
              <line x1="144" y1="102" x2="56" y2="190" stroke="${accent}" stroke-width="1.3"/>
              <circle cx="100" cy="90" r="6" fill="${paper}" stroke="${ink}" stroke-width="1.5"/>
              <circle cx="100" cy="202" r="6" fill="${paper}" stroke="${ink}" stroke-width="1.5"/>
              <circle cx="44" cy="146" r="6" fill="${paper}" stroke="${ink}" stroke-width="1.5"/>
              <circle cx="156" cy="146" r="6" fill="${paper}" stroke="${ink}" stroke-width="1.5"/>
              <circle cx="100" cy="146" r="10" fill="${accent}"/>
            `
            : id.includes("pedagogical")
            ? `
              <path d="M40,196 L100,90 L160,196 Z" fill="${accent}" fill-opacity="0.14" stroke="${ink}" stroke-width="1.5"/>
              <rect x="64" y="168" width="72" height="16" fill="${paper}" stroke="${ink}" stroke-width="1.4"/>
              <rect x="78" y="148" width="44" height="20" fill="${paper}" stroke="${ink}" stroke-width="1.4"/>
              <rect x="90" y="128" width="20" height="20" fill="${accent}" fill-opacity="0.35" stroke="${ink}" stroke-width="1.4"/>
              <circle cx="100" cy="108" r="10" fill="${accent}" fill-opacity="0.8"/>
              <line x1="100" y1="78" x2="100" y2="92" stroke="${accent}" stroke-width="1.5"/>
              <line x1="76" y1="90" x2="86" y2="99" stroke="${accent}" stroke-width="1.3"/>
              <line x1="124" y1="90" x2="114" y2="99" stroke="${accent}" stroke-width="1.3"/>
            `
            : id.includes("epistemic")
            ? `
              <line x1="100" y1="86" x2="100" y2="206" stroke="${ink}" stroke-width="2"/>
              <line x1="42" y1="118" x2="158" y2="118" stroke="${ink}" stroke-width="2"/>
              <path d="M74,206 L126,206" stroke="${ink}" stroke-width="2.4"/>
              <path d="M48,118 L34,158 L62,158 Z" fill="none" stroke="${ink}" stroke-width="1.3"/>
              <path d="M28,158 Q48,176 68,158 Z" fill="${accent}" fill-opacity="0.3" stroke="${ink}" stroke-width="1.4"/>
              <path d="M152,118 L138,158 L166,158 Z" fill="none" stroke="${ink}" stroke-width="1.3"/>
              <path d="M132,158 Q152,176 172,158 Z" fill="${accent}" fill-opacity="0.3" stroke="${ink}" stroke-width="1.4"/>
              <circle cx="100" cy="86" r="7" fill="${accent}"/>
            `
            : id.includes("systems")
            ? `
              <ellipse cx="100" cy="146" rx="68" ry="28" fill="none" stroke="${ink}" stroke-width="1.4" transform="rotate(-18 100 146)"/>
              <ellipse cx="100" cy="146" rx="68" ry="28" fill="none" stroke="${accent}" stroke-width="1.5" transform="rotate(36 100 146)"/>
              <ellipse cx="100" cy="146" rx="68" ry="28" fill="none" stroke="${ink}" stroke-width="1.2" transform="rotate(92 100 146)"/>
              <circle cx="100" cy="146" r="11" fill="${accent}"/>
              <circle cx="152" cy="116" r="6" fill="${paper}" stroke="${ink}" stroke-width="1.5"/>
              <circle cx="52" cy="166" r="6" fill="${paper}" stroke="${ink}" stroke-width="1.5"/>
              <circle cx="118" cy="198" r="5" fill="${paper}" stroke="${accent}" stroke-width="1.5"/>
            `
            : id.includes("framing") || id.includes("questioning")
            ? `
              <rect x="48" y="96" width="104" height="100" fill="none" stroke="${ink}" stroke-width="1.5"/>
              <rect x="64" y="112" width="72" height="68" fill="${accent}" fill-opacity="0.12" stroke="${accent}" stroke-width="1.4"/>
              <circle cx="100" cy="146" r="24" fill="${paper}" stroke="${ink}" stroke-width="1.5"/>
              <line x1="100" y1="84" x2="100" y2="208" stroke="${rule}" stroke-width="1.2"/>
              <line x1="36" y1="146" x2="164" y2="146" stroke="${rule}" stroke-width="1.2"/>
              <path d="M90,137 Q100,124 112,135 Q116,144 102,152 L100,160" fill="none" stroke="${accent}" stroke-width="2.4" stroke-linecap="round"/>
              <circle cx="100" cy="169" r="2.6" fill="${accent}"/>
            `
            : `
              <rect x="54" y="88" width="92" height="118" rx="2" fill="${accent}" fill-opacity="0.18" stroke="${ink}" stroke-width="1.6"/>
              <rect x="64" y="98" width="72" height="98" fill="${paper}" stroke="${accent}" stroke-width="1.3"/>
              <line x1="78" y1="126" x2="122" y2="126" stroke="${ink}" stroke-width="1.4"/>
              <line x1="78" y1="146" x2="122" y2="146" stroke="${rule}" stroke-width="1.3"/>
              <line x1="78" y1="164" x2="112" y2="164" stroke="${rule}" stroke-width="1.3"/>
              <circle cx="100" cy="182" r="5" fill="${accent}"/>
            `
        }
        <text x="100" y="328" text-anchor="middle" font-family="Georgia, serif" font-size="11" letter-spacing="2" fill="${muted}">ARCHIVIST EMBLEM</text>
      </g>

      <!-- Right Study: Practitioner Figure -->
      <g transform="translate(650, 102)">
        <ellipse cx="64" cy="288" rx="48" ry="8" fill="${rule}" opacity="0.55"/>
        <path d="M40,90 L88,90 L112,254 L16,254 Z" fill="${card}" stroke="${ink}" stroke-width="1.6"/>
        <path d="M36,126 L92,126" stroke="${accent}" stroke-width="3"/>
        <circle cx="64" cy="52" r="23" fill="${paper}" stroke="${ink}" stroke-width="1.6"/>
        <path d="M48,38 Q68,20 82,46 Q88,58 76,68" fill="${card}" stroke="${ink}" stroke-width="1.3"/>
        <circle cx="56" cy="50" r="1.9" fill="${ink}"/>
        <path d="M42,118 L8,142 L-6,136" fill="none" stroke="${ink}" stroke-width="1.7"/>
        <circle cx="-12" cy="134" r="10" fill="${paper}" stroke="${accent}" stroke-width="1.6"/>
        <line x1="-19" y1="141" x2="-28" y2="152" stroke="${ink}" stroke-width="2"/>
        <text x="64" y="314" text-anchor="middle" font-family="Georgia, serif" font-size="11" letter-spacing="2" fill="${muted}">PRACTITIONER</text>
      </g>
    `;
  }

  if (variant === "scene-1") {
    // Plate I: Architectural Folio / Library Study Stage
    return `
      ${wash}
      <!-- Classical arched library backdrop -->
      <path d="M126,386 L126,158 Q126,64 256,64 L640,64 Q770,64 770,158 L770,386 Z" fill="${card}" fill-opacity="0.65" stroke="${rule}" stroke-width="1.4"/>
      <path d="M188,386 L188,162 Q188,92 448,92 Q708,92 708,162 L708,386 Z" fill="${paper}" stroke="${ink}" stroke-width="1.4"/>
      <!-- Bookshelves lining the left and right wings -->
      <g stroke="${ink}" stroke-width="1" opacity="0.6">
        <line x1="212" y1="184" x2="316" y2="184"/>
        <line x1="212" y1="234" x2="316" y2="234"/>
        <line x1="212" y1="284" x2="316" y2="284"/>
        <line x1="580" y1="184" x2="684" y2="184"/>
        <line x1="580" y1="234" x2="684" y2="234"/>
        <line x1="580" y1="284" x2="684" y2="284"/>
      </g>
      <g fill="${accent}" fill-opacity="0.26" stroke="${ink}" stroke-width="0.9">
        <rect x="220" y="148" width="12" height="36"/>
        <rect x="235" y="156" width="14" height="28"/>
        <rect x="252" y="144" width="11" height="40"/>
        <rect x="266" y="154" width="16" height="30"/>
        <rect x="285" y="149" width="13" height="35"/>
        <rect x="590" y="148" width="14" height="36"/>
        <rect x="608" y="154" width="11" height="30"/>
        <rect x="623" y="144" width="15" height="40"/>
        <rect x="642" y="156" width="12" height="28"/>
        <rect x="658" y="149" width="14" height="35"/>
      </g>
      <!-- Central Arch Window & Reading Desk -->
      <path d="M352,292 L352,188 Q352,118 448,118 Q544,118 544,188 L544,292 Z" fill="${accent}" fill-opacity="0.1" stroke="${ink}" stroke-width="1.5"/>
      <line x1="448" y1="118" x2="448" y2="292" stroke="${rule}" stroke-width="1.2"/>
      <line x1="352" y1="208" x2="544" y2="208" stroke="${rule}" stroke-width="1.2"/>
      <!-- Warm morning ray -->
      <polygon points="396,126 500,126 568,368 338,368" fill="${accent}" fill-opacity="0.06"/>
      <!-- Scholar's lectern desk in foreground -->
      <path d="M276,340 L620,340 L646,386 L250,386 Z" fill="${card}" stroke="${ink}" stroke-width="1.6"/>
      <rect x="336" y="308" width="224" height="32" fill="${paper}" stroke="${ink}" stroke-width="1.5"/>
      <!-- Open illustrated folio resting on desk -->
      <path d="M372,304 Q410,294 448,306 Q486,294 524,304 L518,332 Q484,322 448,334 Q412,322 378,332 Z" fill="${paper}" stroke="${ink}" stroke-width="1.5"/>
      <line x1="448" y1="306" x2="448" y2="334" stroke="${accent}" stroke-width="1.5"/>
      <!-- Brass desk globe or astrolabe silhouette -->
      <circle cx="576" cy="272" r="24" fill="${accent}" fill-opacity="0.18" stroke="${ink}" stroke-width="1.4"/>
      <ellipse cx="576" cy="272" rx="24" ry="8" fill="none" stroke="${accent}" stroke-width="1.2" transform="rotate(-22 576 272)"/>
      <path d="M576,296 L576,340 M558,340 L594,340" stroke="${ink}" stroke-width="1.6"/>
      <!-- Quill in inkwell -->
      <rect x="310" y="294" width="18" height="14" rx="2" fill="${accent}" fill-opacity="0.45" stroke="${ink}" stroke-width="1.3"/>
      <path d="M319,294 Q306,262 292,248 Q314,256 322,282" fill="${paper}" stroke="${ink}" stroke-width="1.3"/>
    `;
  }

  if (variant === "scene-2") {
    // Plate II: Working Diagram & Analytical Desk Plate
    return `
      ${wash}
      <!-- Framed archival drafting sheet -->
      <rect x="136" y="72" width="624" height="314" fill="${card}" fill-opacity="0.45" stroke="${ink}" stroke-width="1.5"/>
      <rect x="150" y="86" width="596" height="286" fill="${paper}" stroke="${rule}" stroke-width="1"/>
      <!-- Faint drafting grid -->
      <g stroke="${rule}" stroke-width="0.7" opacity="0.65">
        <line x1="150" y1="158" x2="746" y2="158"/>
        <line x1="150" y1="229" x2="746" y2="229"/>
        <line x1="150" y1="300" x2="746" y2="300"/>
        <line x1="298" y1="86" x2="298" y2="372"/>
        <line x1="448" y1="86" x2="448" y2="372"/>
        <line x1="598" y1="86" x2="598" y2="372"/>
      </g>
      ${
        id.includes("ai-literacy")
          ? `
            <!-- Neural flow schematic engraved in sepia & cloth ink -->
            <g stroke="${ink}" stroke-width="1.2" opacity="0.55">
              <line x1="258" y1="146" x2="448" y2="128"/>
              <line x1="258" y1="146" x2="448" y2="228"/>
              <line x1="258" y1="228" x2="448" y2="128"/>
              <line x1="258" y1="228" x2="448" y2="228"/>
              <line x1="258" y1="228" x2="448" y2="318"/>
              <line x1="258" y1="312" x2="448" y2="228"/>
              <line x1="258" y1="312" x2="448" y2="318"/>
              <line x1="448" y1="128" x2="638" y2="178"/>
              <line x1="448" y1="228" x2="638" y2="178"/>
              <line x1="448" y1="228" x2="638" y2="278"/>
              <line x1="448" y1="318" x2="638" y2="278"/>
            </g>
            <g fill="${paper}" stroke="${ink}" stroke-width="1.7">
              <circle cx="258" cy="146" r="18"/><circle cx="258" cy="228" r="18"/><circle cx="258" cy="312" r="18"/>
              <circle cx="448" cy="128" r="21" fill="${accent}" fill-opacity="0.22"/><circle cx="448" cy="228" r="21" fill="${accent}" fill-opacity="0.34"/><circle cx="448" cy="318" r="21" fill="${accent}" fill-opacity="0.22"/>
              <circle cx="638" cy="178" r="20" stroke="${accent}"/><circle cx="638" cy="278" r="20" stroke="${accent}"/>
            </g>
          `
          : id.includes("systems")
          ? `
            <!-- Interlocking feedback loop rings -->
            <circle cx="360" cy="228" r="98" fill="${accent}" fill-opacity="0.1" stroke="${ink}" stroke-width="1.7"/>
            <circle cx="520" cy="228" r="98" fill="${accent}" fill-opacity="0.15" stroke="${accent}" stroke-width="1.7"/>
            <circle cx="440" cy="170" r="68" fill="none" stroke="${ink}" stroke-dasharray="6 4" stroke-width="1.4"/>
            <circle cx="440" cy="228" r="12" fill="${accent}"/>
            <path d="M352,130 L368,128 L360,144 Z" fill="${ink}"/>
            <path d="M524,326 L508,328 L516,312 Z" fill="${accent}"/>
          `
          : `
            <!-- Concentric archival compass & ruled manuscript diagram -->
            <circle cx="448" cy="229" r="112" fill="${accent}" fill-opacity="0.08" stroke="${ink}" stroke-width="1.5"/>
            <circle cx="448" cy="229" r="78" fill="none" stroke="${accent}" stroke-width="1.4"/>
            <circle cx="448" cy="229" r="42" fill="${paper}" stroke="${ink}" stroke-width="1.4"/>
            <polygon points="448,108 462,215 448,229 434,215" fill="${accent}" fill-opacity="0.72"/>
            <polygon points="448,350 462,243 448,229 434,243" fill="${ink}" fill-opacity="0.28"/>
            <line x1="210" y1="229" x2="686" y2="229" stroke="${ink}" stroke-width="1.1"/>
            <rect x="206" y="138" width="94" height="58" fill="${paper}" stroke="${ink}" stroke-width="1.3"/>
            <rect x="596" y="264" width="96" height="58" fill="${paper}" stroke="${accent}" stroke-width="1.3"/>
          `
      }
      <!-- Fine brass dividers resting on bottom corner -->
      <path d="M620,358 L698,318 L666,386" fill="none" stroke="${accent}" stroke-width="2" stroke-linecap="round"/>
      <circle cx="698" cy="318" r="5" fill="${accent}"/>
    `;
  }

  // Plate III: Open Horizon / Observatory Closing Tableau
  return `
    ${wash}
    <!-- Sun & crescent horizon medallion -->
    <path d="M126,356 L770,356" stroke="${ink}" stroke-width="1.6"/>
    <circle cx="448" cy="238" r="102" fill="${accent}" fill-opacity="0.14" stroke="${accent}" stroke-width="1.4"/>
    <circle cx="448" cy="238" r="68" fill="${paper}" fill-opacity="0.72" stroke="${rule}" stroke-width="1.2"/>
    <!-- Layered watercolour ridges -->
    <path d="M126,356 Q256,262 396,312 T646,274 L770,312 L770,356 Z" fill="${accent}" fill-opacity="0.2" stroke="${ink}" stroke-width="1.4"/>
    <path d="M126,356 Q296,294 468,328 T770,302 L770,356 Z" fill="${card}" fill-opacity="0.9" stroke="${ink}" stroke-width="1.3"/>
    <!-- Classical stone observatory / beacon on the ridge -->
    <g transform="translate(418, 178)">
      <rect x="12" y="48" width="36" height="92" fill="${paper}" stroke="${ink}" stroke-width="1.6"/>
      <path d="M8,48 L52,48 L48,30 Q30,10 12,30 Z" fill="${accent}" fill-opacity="0.45" stroke="${ink}" stroke-width="1.5"/>
      <line x1="30" y1="6" x2="30" y2="18" stroke="${ink}" stroke-width="1.5"/>
      <rect x="24" y="66" width="12" height="22" rx="6" fill="${accent}" fill-opacity="0.3" stroke="${ink}" stroke-width="1.2"/>
      <path d="M22,140 L22,116 Q30,104 38,116 L38,140 Z" fill="${card}" stroke="${ink}" stroke-width="1.2"/>
    </g>
    <!-- Ascending ink birds echoing the reader's imaginative theme -->
    <g fill="none" stroke="${ink}" stroke-width="1.4" stroke-linecap="round">
      <path d="M248,162 Q260,152 272,162 Q284,152 296,162"/>
      <path d="M294,132 Q303,124 312,132 Q321,124 330,132"/>
      <path d="M598,150 Q610,140 622,150 Q634,140 646,150"/>
      <path d="M558,182 Q566,174 574,182 Q582,174 590,182"/>
    </g>
  `;
}

function renderArchivalPlateSvg(
  bookId: string,
  title: string,
  plateTitle: string,
  variant: PlateVariant,
  palette: StorybookPalette
): string {
  const { paper, ink, muted, accent, rule } = palette;
  const motif = getMotifSvg(bookId, variant, palette);
  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 896 504" width="1280" height="720" role="img" aria-label="${escapeXml(plateTitle)}">
  <defs>
    <radialGradient id="vg" cx="50%" cy="46%" r="64%">
      <stop offset="0%" stop-color="${paper}" stop-opacity="0"/>
      <stop offset="100%" stop-color="#d8cfbd" stop-opacity="0.34"/>
    </radialGradient>
  </defs>
  <rect width="896" height="504" fill="${paper}"/>
  <rect width="896" height="504" fill="url(#vg)"/>
  <rect x="20" y="18" width="856" height="468" fill="none" stroke="${rule}" stroke-width="1.2"/>
  <rect x="28" y="26" width="840" height="452" fill="none" stroke="${accent}" stroke-opacity="0.45" stroke-width="0.9"/>
  <!-- Corner archival ornaments -->
  <g stroke="${accent}" stroke-width="1.2" opacity="0.68">
    <path d="M28,44 L44,26 M852,26 L868,44 M28,460 L44,478 M852,478 L868,460"/>
  </g>
  ${motif}
  <!-- Running plate caption -->
  <text x="448" y="452" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-style="italic" font-size="16" fill="${ink}">${escapeXml(plateTitle)}</text>
  <text x="448" y="470" text-anchor="middle" font-family="Georgia, serif" font-size="9.5" letter-spacing="2.4" fill="${muted}">${escapeXml(title.toUpperCase())}</text>
</svg>`.trim();

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function createFutureSkillArtworkSet(params: {
  bookId: string;
  title: string;
  palette: StorybookPalette;
  captions: [string, string, string];
}): FutureSkillArtworkSet {
  const { bookId, title, palette, captions } = params;
  return {
    charSheetImageUrl: renderArchivalPlateSvg(
      bookId,
      title,
      `${title} — Cast & Instruments Sheet`,
      "char-sheet",
      palette
    ),
    scene1Url: renderArchivalPlateSvg(bookId, title, captions[0], "scene-1", palette),
    scene2Url: renderArchivalPlateSvg(bookId, title, captions[1], "scene-2", palette),
    scene3Url: renderArchivalPlateSvg(bookId, title, captions[2], "scene-3", palette),
  };
}
