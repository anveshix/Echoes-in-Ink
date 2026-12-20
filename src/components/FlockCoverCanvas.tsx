import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  FLOCK_SHAPES,
  FLOCK_WORLDS,
  type FlockShapeId,
  type FlockWorldId,
  buildFlockGroundSvg,
  computeFlockTarget,
  getSkyRampColors,
} from "../data/flockWorlds";

export interface FlockCoverCanvasProps {
  headline: string;
  worldId: FlockWorldId;
  shapeId: FlockShapeId;
  isNight: boolean;
  isFlying: boolean;
  writePulse: number;
  onModeChange?: (mode: "rest" | "fly" | "land") => void;
  onLightChange?: (night: boolean) => void;
  onWorldChange?: (world: FlockWorldId) => void;
  onShapeChange?: (shape: FlockShapeId) => void;
}

interface Grain {
  hx: number;
  hy: number;
  ox: number;
  oy: number;
  oz: number;
  vx: number;
  vy: number;
  vz: number;
  gx: number;
  gy: number;
  gz: number;
  qx: number;
  qy: number;
  qz: number;
  branch: number;
  straggler: number;
  phase: number;
  tint: number; // 0 = ink, 1 = amber highlight
  size: number;
}

function hash01(i: number, salt: number): number {
  let x = (Math.imul(i + 1, 374761393) + Math.imul(salt + 1, 668265263)) | 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967295;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

function wrapHeadlineLines(text: string): string[] {
  const words = (text.trim() || "Echoes in Ink").split(/\s+/);
  if (words.length >= 2 && words.join(" ").length > 10) {
    if (words.length === 3 && words[1].toLowerCase() === "in") {
      return [words[0], `${words[1]} ${words[2]}`];
    }
    const mid = Math.ceil(words.length / 2);
    return [words.slice(0, mid).join(" "), words.slice(mid).join(" ")];
  }
  return [words.join(" ")];
}

function sampleHeadlineGrains(
  headline: string,
  w: number,
  h: number
): Grain[] {
  const off = document.createElement("canvas");
  const sw = Math.max(240, Math.round(w));
  const sh = Math.max(220, Math.round(h));
  off.width = sw;
  off.height = sh;
  const ctx = off.getContext("2d", { willReadFrequently: true });
  if (!ctx) return [];

  ctx.clearRect(0, 0, sw, sh);
  ctx.fillStyle = "#000000";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";

  const padX = Math.max(28, sw * 0.068);
  const lines = wrapHeadlineLines(headline);
  const maxChars = Math.max(...lines.map((l) => l.length));
  const fontPx = Math.max(
    40,
    Math.min(sh * 0.145, ((sw - padX * 2) * 0.92) / Math.max(4.4, maxChars * 0.56))
  );
  const lineH = fontPx * 0.9;
  const headCenterY = sh * 0.34;
  const startY = headCenterY - ((lines.length - 1) * lineH) / 2;

  ctx.font = `800 ${Math.round(fontPx)}px "Bricolage Grotesque", "Fraunces", Georgia, sans-serif`;
  lines.forEach((line, idx) => {
    ctx.fillText(line, padX, startY + idx * lineH);
  });

  // Also sample a compact lead-line silhouette band so the full page feels alive lifting off
  const noteY = startY + (lines.length - 1) * lineH + lineH * 0.92;
  ctx.font = `italic 500 ${Math.max(13, Math.round(sh * 0.024))}px "Fraunces", Georgia, serif`;
  ctx.fillText("Every letter here is real text and also a flock of grains.", padX, noteY);
  ctx.fillText("Lift the page, stir the murmuration, and land softly.", padX, noteY + sh * 0.036);

  // Subtle decorative horizontal rule under headline
  ctx.fillRect(padX, noteY + sh * 0.088, Math.min(200, sw * 0.3), 2.5);

  const img = ctx.getImageData(0, 0, sw, sh).data;
  const pts: Array<[number, number, number]> = [];
  const step = Math.max(2, Math.round(Math.sqrt((sw * sh) / 95000)));

  for (let y = 0; y < sh; y += step) {
    const rowOff = y * sw * 4;
    for (let x = 0; x < sw; x += step) {
      const a = img[rowOff + x * 4 + 3];
      if (a > 105) {
        const isAmber = y < startY - lineH * 0.12 && x > padX + sw * 0.2 ? 1 : 0;
        pts.push([x, y, isAmber]);
      }
    }
  }

  // Subsample evenly to keep smooth 60fps on every laptop & phone
  const MAX_GRAINS = 4200;
  const stride = pts.length > MAX_GRAINS ? pts.length / MAX_GRAINS : 1;
  const grains: Grain[] = [];

  for (let k = 0, idx = 0; idx < pts.length && grains.length < MAX_GRAINS; k++, idx = Math.floor(k * stride)) {
    const [hx, hy, tint] = pts[idx];
    const r1 = hash01(k, 1);
    const r2 = hash01(k, 2);
    const r3 = hash01(k, 3);
    const r4 = hash01(k, 4);
    const r5 = hash01(k, 5);
    const r6 = hash01(k, 6);

    let qx = r1 * 2 - 1;
    qx = Math.sign(qx) * Math.pow(Math.abs(qx), 1.2);
    let qy = r2 + r4 - 1;
    let qz = r3 + r5 - 1;
    const isStraggler = r4 < 0.03 ? 1 : 0;
    if (isStraggler) {
      const boost = 1 + 0.85 * (1 - r4 / 0.03);
      qx *= boost;
      qy *= boost;
      qz *= boost;
    }

    grains.push({
      hx,
      hy,
      ox: 0,
      oy: 0,
      oz: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      gx: r1,
      gy: r2,
      gz: r3,
      qx,
      qy,
      qz,
      branch: r6 > 0.66 ? 1 : 0,
      straggler: isStraggler,
      phase: r5 * Math.PI * 2,
      tint: tint || (r6 > 0.9 ? 1 : 0),
      size: 1.55 + r1 * 1.45,
    });
  }

  return grains;
}

interface Star {
  x: number;
  y: number;
  big: number;
  phase: number;
  speed: number;
}

function makeStars(count: number): Star[] {
  const arr: Star[] = [];
  for (let i = 0; i < count; i++) {
    arr.push({
      x: hash01(i, 91),
      y: hash01(i, 92) * 0.84,
      big: Math.pow(hash01(i, 93), 2.1),
      phase: hash01(i, 94) * Math.PI * 2,
      speed: 1.2 + hash01(i, 95) * 2.4,
    });
  }
  return arr;
}

export function FlockCoverCanvas({
  headline,
  worldId,
  shapeId,
  isNight,
  isFlying,
  writePulse,
  onModeChange,
  onLightChange,
  onWorldChange,
  onShapeChange,
}: FlockCoverCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const sizeRef = useRef({ w: 720, h: 700 });
  const starsRef = useRef<Star[]>(makeStars(160));
  const grainsRef = useRef<Grain[]>([]);

  const simRef = useRef({
    mode: "rest" as "rest" | "fly" | "land",
    modeT: 0,
    clock: 2.5,
    night: isNight ? 1 : 0,
    nightFrom: isNight ? 1 : 0,
    nightGoal: isNight ? 1 : 0,
    nightT0: 0,
    originX: 200,
    originY: 360,
    ptrX: -9999,
    ptrY: -9999,
    ptrAge: 10,
    strike: 0,
    writeW: 0,
    writeUntil: 0,
    simNow: 0,
    active: false,
    ambientT: 0,
  });

  const propsRef = useRef({
    headline,
    worldId,
    shapeId,
    isNight,
    onModeChange,
    onLightChange,
    onWorldChange,
    onShapeChange,
  });
  propsRef.current = {
    headline,
    worldId,
    shapeId,
    isNight,
    onModeChange,
    onLightChange,
    onWorldChange,
    onShapeChange,
  };

  const rafRef = useRef<number | null>(null);
  const wakeRef = useRef<(() => void) | null>(null);
  const lastWritePulseRef = useRef(writePulse);

  const [stageSize, setStageSize] = useState({ w: 760, h: 740 });
  const world = FLOCK_WORLDS[worldId];

  // Memoized ground SVG markup matching real stage aspect ratio so grass/trees stay strictly below the horizon
  const groundSvgMarkup = useMemo(
    () => buildFlockGroundSvg(worldId, stageSize.w, stageSize.h, 20261),
    [worldId, stageSize.w, stageSize.h]
  );

  // Sync external isFlying prop changes into smooth take-off / landing transitions
  useEffect(() => {
    const s = simRef.current;
    if (isFlying && s.mode !== "fly") {
      s.mode = "fly";
      s.modeT = 0;
      s.clock = Math.max(s.clock, 2.5);
      s.originX = sizeRef.current.w * 0.28;
      s.originY = sizeRef.current.h * 0.56;
      s.active = true;
      wakeRef.current?.();
      propsRef.current.onModeChange?.("fly");
    } else if (!isFlying && s.mode === "fly") {
      s.mode = "land";
      s.modeT = 0;
      s.active = true;
      wakeRef.current?.();
      propsRef.current.onModeChange?.("land");
    }
  }, [isFlying]);

  // Sync external day/night prop cleanly
  useEffect(() => {
    const s = simRef.current;
    const goal = isNight ? 1 : 0;
    if (s.nightGoal !== goal) {
      s.nightFrom = s.night;
      s.nightGoal = goal;
      s.nightT0 = s.simNow;
      s.active = true;
      wakeRef.current?.();
    }
  }, [isNight]);

  // Re-sample headline grains when text changes
  useEffect(() => {
    const { w, h } = sizeRef.current;
    grainsRef.current = sampleHeadlineGrains(headline, w, h);
    if (simRef.current.mode === "fly") {
      simRef.current.writeUntil = simRef.current.simNow + 2.4;
      simRef.current.active = true;
    }
    wakeRef.current?.();
  }, [headline]);

  // Trigger brief "write headline in the sky" pulse when requested
  useEffect(() => {
    if (writePulse === lastWritePulseRef.current) return;
    lastWritePulseRef.current = writePulse;
    if (simRef.current.mode === "fly") {
      simRef.current.writeUntil = simRef.current.simNow + 2.5;
      simRef.current.active = true;
      wakeRef.current?.();
    }
  }, [writePulse]);

  // Repaint on world or shape switch even when resting
  useEffect(() => {
    wakeRef.current?.();
  }, [worldId, shapeId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    let disposed = false;
    let lastTs = performance.now();
    const targetOut: [number, number, number] = [0, 0, 0];

    const resize = () => {
      const rect = wrap.getBoundingClientRect();
      const w = Math.max(240, Math.round(rect.width || 720));
      const h = Math.max(260, Math.round(rect.height || 680));
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      sizeRef.current = { w, h };
      setStageSize((prev) =>
        Math.abs(prev.w - w) >= 4 || Math.abs(prev.h - h) >= 4 ? { w, h } : prev
      );
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      grainsRef.current = sampleHeadlineGrains(propsRef.current.headline, w, h);
      drawFrame();
    };

    const drawSkyAndWater = (w: number, h: number) => {
      const s = simRef.current;
      const curWorld = FLOCK_WORLDS[propsRef.current.worldId];
      const n = s.night;
      const ramp = getSkyRampColors(curWorld, n);

      // 5-stop vertical sky gradient matching fly-your-imagination-in-flock
      const skyGrad = ctx.createLinearGradient(0, 0, w * 0.08, h);
      skyGrad.addColorStop(0, ramp[0]);
      skyGrad.addColorStop(0.32, ramp[1]);
      skyGrad.addColorStop(0.58, ramp[2]);
      skyGrad.addColorStop(0.8, ramp[3]);
      skyGrad.addColorStop(1, ramp[4]);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, h);

      // Warm sun afterglow (day)
      if (curWorld.light > 0 && n < 0.99) {
        const sx = w * 0.78;
        const sy = h * 0.14;
        const sr = Math.min(w, h) * 0.56;
        const g = ctx.createRadialGradient(sx, sy, 4, sx, sy, sr);
        const alpha = curWorld.light * (1 - n) * 0.42;
        g.addColorStop(0, `rgba(255,244,224,${alpha.toFixed(3)})`);
        g.addColorStop(
          0.35,
          `rgba(${Math.round(curWorld.glow[0] * 255)},${Math.round(curWorld.glow[1] * 255)},${Math.round(curWorld.glow[2] * 255)},${(alpha * 0.58).toFixed(3)})`
        );
        g.addColorStop(1, "rgba(255,210,160,0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }

      // Soft cirrus & horizon cloud bars
      if (curWorld.cloud > 0) {
        const cAlpha = curWorld.cloud * (0.18 + 0.1 * (1 - n));
        ctx.save();
        for (let i = 0; i < 4; i++) {
          const cx = w * (0.18 + i * 0.24 + Math.sin(s.ambientT * 0.08 + i * 1.7) * 0.03);
          const cy = h * (0.58 + (i % 2) * 0.09);
          const rw = w * (0.24 + (i % 3) * 0.08);
          const rh = h * 0.022;
          const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, rw);
          if (n > 0.5) {
            cg.addColorStop(0, `rgba(42,58,96,${(cAlpha * 0.9).toFixed(3)})`);
          } else {
            const sh = curWorld.shade[i % 2];
            cg.addColorStop(
              0,
              `rgba(${Math.round(sh[0] * 255)},${Math.round(sh[1] * 255)},${Math.round(sh[2] * 255)},${cAlpha.toFixed(3)})`
            );
          }
          cg.addColorStop(1, "rgba(255,255,255,0)");
          ctx.fillStyle = cg;
          ctx.beginPath();
          ctx.ellipse(cx, cy, rw, rh * 2.2, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Twinkling stars at night
      if (curWorld.stars > 0 && n > 0.04) {
        const stars = starsRef.current;
        ctx.save();
        for (let i = 0; i < stars.length; i++) {
          const st = stars[i];
          const tw = 0.65 + 0.35 * Math.sin(s.clock * st.speed + st.phase);
          const fadeY = smoothstep(0.84, 0.38, st.y);
          const a = n * n * curWorld.stars * tw * fadeY * (0.3 + 0.7 * st.big);
          if (a < 0.04) continue;
          ctx.fillStyle = `rgba(226,236,255,${a.toFixed(3)})`;
          const rad = 0.65 + st.big * 1.45;
          ctx.beginPath();
          ctx.arc(st.x * w, st.y * h, rad, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Luminous moon at night (right side sky)
      if (curWorld.light > 0 && n > 0.04) {
        const mx = w * 0.87;
        const my = h * 0.17;
        const mr = Math.max(12, Math.min(w, h) * 0.031);
        ctx.save();
        const mg = ctx.createRadialGradient(mx, my, mr * 0.3, mx, my, mr * 5.2);
        mg.addColorStop(0, `rgba(195,212,248,${(0.32 * n).toFixed(3)})`);
        mg.addColorStop(0.5, `rgba(130,152,202,${(0.12 * n).toFixed(3)})`);
        mg.addColorStop(1, "rgba(130,152,202,0)");
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(mx, my, mr * 5.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `rgba(238,236,222,${n.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(mx, my, mr, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Subtle paper ruling lines in "paper" world
      if (curWorld.id === "paper") {
        ctx.save();
        ctx.strokeStyle =
          n > 0.5 ? "rgba(255,255,255,0.05)" : "rgba(16,19,26,0.045)";
        ctx.lineWidth = 1;
        for (let y = 44; y < h; y += 36) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Rippled water surface below waterline
      if (curWorld.water < 1) {
        const yW = h * curWorld.water;
        const wGrad = ctx.createLinearGradient(0, yW, 0, h);
        if (n > 0.5) {
          wGrad.addColorStop(0, "rgba(22,38,68,0.88)");
          wGrad.addColorStop(1, "rgba(8,14,28,0.96)");
        } else {
          wGrad.addColorStop(0, ramp[4]);
          wGrad.addColorStop(1, "rgba(38,44,72,0.82)");
        }
        ctx.fillStyle = wGrad;
        ctx.fillRect(0, yW, w, h - yW);

        // Broken shimmer path on water (moonlit at night, warm afterglow by day)
        ctx.save();
        const shimmerX = n > 0.5 ? w * 0.87 : w * 0.78;
        const waterH = h - yW;
        for (let ry = 4; ry < waterH; ry += 5) {
          const d = ry / Math.max(1, waterH);
          const wave = Math.sin(ry * 0.48 - s.clock * 1.9 + d * 6) * 0.5 + 0.5;
          const sw = (14 + d * 95) * (0.45 + 0.65 * wave);
          const a = (0.08 + 0.24 * Math.pow(wave, 3)) * (1 - d * 0.4) * curWorld.light;
          ctx.fillStyle =
            n > 0.5
              ? `rgba(210,224,250,${a.toFixed(3)})`
              : `rgba(255,222,184,${(a * 0.78).toFixed(3)})`;
          ctx.fillRect(
            shimmerX - sw * 0.5 + Math.sin(ry * 0.3 + s.clock) * 6,
            yW + ry,
            sw,
            1.6
          );
        }
        ctx.restore();
      }
    };

    const drawFrame = () => {
      const { w, h } = sizeRef.current;
      const s = simRef.current;
      const grains = grainsRef.current;
      const n = s.night;
      const depth = h * 1.35;

      drawSkyAndWater(w, h);

      if (s.mode === "rest" && s.writeW < 0.01) {
        // Gentle drifting ambient bird silhouettes across sky even at rest so it feels poetic & alive
        const ambAlpha = 0.28 + 0.14 * n;
        ctx.save();
        ctx.fillStyle =
          n > 0.5
            ? `rgba(220,232,255,${ambAlpha.toFixed(3)})`
            : `rgba(16,19,26,${(ambAlpha * 0.62).toFixed(3)})`;
        for (let i = 0; i < 14; i++) {
          const speed = 0.018 + (i % 4) * 0.006;
          const bx = ((hash01(i, 41) + s.ambientT * speed) % 1.18 - 0.09) * w;
          const by =
            h * (0.14 + hash01(i, 42) * 0.24) +
            Math.sin(s.ambientT * 1.3 + i * 1.9) * 8;
          const wing = 3.2 + (i % 3) * 1.1;
          const flap = Math.sin(s.ambientT * 5.2 + i * 1.4) * wing * 0.45;
          ctx.beginPath();
          ctx.moveTo(bx - wing, by - flap);
          ctx.quadraticCurveTo(bx - wing * 0.35, by - wing * 0.5, bx, by);
          ctx.quadraticCurveTo(bx + wing * 0.35, by - wing * 0.5, bx + wing, by - flap);
          ctx.strokeStyle = ctx.fillStyle;
          ctx.lineWidth = 1.25;
          ctx.stroke();
        }
        ctx.restore();
        return;
      }

      // Draw every airborne grain with perspective scale & slow-shutter velocity streaks
      ctx.save();
      ctx.lineCap = "round";

      const dayR = 16;
      const dayG = 19;
      const dayB = 26;
      const nightR = 228;
      const nightG = 234;
      const nightB = 248;

      const baseR = dayR + (nightR - dayR) * n;
      const baseG = dayG + (nightG - dayG) * n;
      const baseB = dayB + (nightB - dayB) * n;

      for (let i = 0; i < grains.length; i++) {
        const gr = grains[i];
        const dist = Math.hypot(gr.ox, gr.oy, gr.oz);
        if (dist < 0.7 && s.mode === "rest") continue;

        const px = gr.hx + gr.ox;
        const py = gr.hy + gr.oy;
        const pz = gr.oz;

        const persp = depth / Math.max(120, depth - pz);
        const sx = w * 0.5 + (px - w * 0.5) * persp;
        const sy = h * 0.5 + (py - h * 0.5) * persp;

        if (sx < -24 || sx > w + 24 || sy < -24 || sy > h + 24) continue;

        const farFade = clamp01(-pz / depth);
        const alpha = (0.76 + 0.18 * (1 - gr.straggler)) * (1 - 0.32 * farFade);
        const sz = Math.max(1.1, gr.size * Math.pow(persp, 1.15));

        const r = gr.tint ? Math.round(baseR + (235 - baseR) * 0.55) : Math.round(baseR);
        const g = gr.tint ? Math.round(baseG + (182 - baseG) * 0.55) : Math.round(baseG);
        const b = gr.tint ? Math.round(baseB + (88 - baseB) * 0.45) : Math.round(baseB);

        const svx = gr.vx * persp * 0.011;
        const svy = gr.vy * persp * 0.011;
        const sl = Math.hypot(svx, svy);

        if (sl > 1.4 && s.mode !== "rest") {
          const cap = Math.min(sl, 11);
          const dx = (svx / sl) * cap;
          const dy = (svy / sl) * cap;
          ctx.strokeStyle = `rgba(${r},${g},${b},${(alpha * 0.85).toFixed(3)})`;
          ctx.lineWidth = sz * 0.88;
          ctx.beginPath();
          ctx.moveTo(sx - dx, sy - dy);
          ctx.lineTo(sx, sy);
          ctx.stroke();
        } else {
          ctx.fillStyle = `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
          ctx.fillRect(sx - sz * 0.5, sy - sz * 0.5, sz, sz);
        }
      }

      ctx.restore();
    };

    const stepPhysics = (dt: number) => {
      const s = simRef.current;
      const { w, h } = sizeRef.current;
      const depth = h * 1.35;
      const grains = grainsRef.current;
      const shape = propsRef.current.shapeId;

      s.clock += dt;
      s.modeT += dt;
      s.simNow += dt;
      s.ambientT += dt;
      s.ptrAge += dt;

      // Smooth day/night transition
      if (s.night !== s.nightGoal && s.simNow >= s.nightT0) {
        const nt = clamp01((s.simNow - s.nightT0) / 2.2);
        const e = nt * nt * (3 - 2 * nt);
        s.night = nt >= 1 ? s.nightGoal : s.nightFrom + (s.nightGoal - s.nightFrom) * e;
      }

      // Sky-writing blend envelope
      const wantWrite = s.mode === "fly" && s.simNow < s.writeUntil ? 1 : 0;
      s.writeW += (wantWrite - s.writeW) * Math.min(1, dt * (wantWrite ? 2.4 : 2.8));

      // Pointer repulsion + click strike
      const ptrStrength =
        Math.max(0, 1 - s.ptrAge / 1.4) * 5200 + s.strike * 34000;
      const ptrRadius = 115 + Math.min(1, s.strike * 2.4) * 140;
      s.strike *= Math.pow(0.025, dt);

      let anyMoving = s.mode === "fly" || s.night !== s.nightGoal;

      for (let i = 0; i < grains.length; i++) {
        const gr = grains[i];

        let f = 0;
        if (s.mode === "fly") {
          const dOrig = Math.hypot(gr.hx - s.originX, gr.hy - s.originY) / 920;
          const waveDelay = dOrig + gr.gx * gr.gx * 0.42;
          f = smoothstep(0, 0.42, s.modeT - waveDelay);
        } else if (s.mode === "land") {
          const waveDelay = 0.65 * (gr.hy / Math.max(1, h)) + gr.gx * 0.34;
          f = 1 - smoothstep(0, 0.3, s.modeT - waveDelay);
        }

        const px = gr.hx + gr.ox;
        const py = gr.hy + gr.oy;
        const pz = gr.oz;

        // Home spring with soft landing arc
        const dist = Math.hypot(gr.ox, gr.oy, gr.oz);
        let axH = 0;
        let ayH = 0;
        let azH = 0;
        if (dist > 0.05) {
          const desMag = Math.min(1250, dist * 7.5 + 50);
          const inv = -desMag / dist;
          const arc = Math.min(dist, 120) * smoothstep(3, 28, dist);
          axH = (gr.ox * inv - gr.vx) * 11;
          ayH = (gr.oy * inv - gr.vy) * 11;
          azH = (gr.oz * inv - gr.vz) * 11 + arc * 4.5;
        }

        // Flock spring toward 3D shape or sky-written headline
        let axF = 0;
        let ayF = 0;
        let azF = 0;
        if (f > 0.002) {
          computeFlockTarget(
            shape,
            gr.gx,
            gr.gy,
            gr.gz,
            gr.qx,
            gr.qy,
            gr.qz,
            gr.branch,
            s.clock,
            w,
            h,
            depth,
            targetOut
          );

          // Sky-write blend: lift headline slightly larger & centered in front of the flock
          const wr = s.writeW;
          if (wr > 0.01) {
            const twx = w * 0.5 + (gr.hx - w * 0.36) * 1.12;
            const twy = h * 0.38 + (gr.hy - h * 0.36) * 1.12;
            const twz = 160;
            targetOut[0] = targetOut[0] * (1 - wr) + twx * wr;
            targetOut[1] = targetOut[1] * (1 - wr) + twy * wr;
            targetOut[2] = targetOut[2] * (1 - wr) + twz * wr;
          }

          const k = (shape === "ribbon" ? 10 + gr.gy * 12 : 20 + gr.gy * 11) + wr * 38;
          const damp = 2 * Math.sqrt(k) * (0.8 + 0.18 * wr);
          axF = k * (targetOut[0] - px) - damp * gr.vx;
          ayF = k * (targetOut[1] - py) - damp * gr.vy;
          azF = k * (targetOut[2] - pz) - damp * gr.vz;

          // Ambient organic murmur turbulence
          const turb = (shape === "ribbon" ? 160 : 52) * (1 - 0.85 * wr);
          axF += Math.sin(py * 0.013 + s.clock * 1.4 + gr.phase) * turb;
          ayF += Math.sin(px * 0.011 - s.clock * 1.2 + gr.gx * 6) * turb;
          azF += Math.sin((px + py) * 0.009 + s.clock) * turb;

          // Pointer push & strike scatter
          if (ptrStrength > 8) {
            const persp = depth / Math.max(120, depth - pz);
            const sx = w * 0.5 + (px - w * 0.5) * persp;
            const sy = h * 0.5 + (py - h * 0.5) * persp;
            const dpx = sx - s.ptrX;
            const dpy = sy - s.ptrY;
            const dl = Math.hypot(dpx, dpy);
            if (dl < ptrRadius) {
              const fall = 1 - dl / ptrRadius;
              const force = fall * fall * ptrStrength;
              axF += (dpx / Math.max(1, dl)) * force;
              ayF += (dpy / Math.max(1, dl)) * force;
              azF += (gr.gz - 0.5) * force * 0.7;
            }
          }
        }

        const lift = f * (1 - f) * 4;
        const ax = axH * (1 - f) + axF * f + lift * (gr.gx - 0.5) * 1400;
        const ay = ayH * (1 - f) + ayF * f + lift * ((gr.gy - 0.5) * 1200 - 720);
        const az = azH * (1 - f) + azF * f + lift * (gr.gz - 0.5) * 1500;

        gr.vx += ax * dt;
        gr.vy += ay * dt;
        gr.vz += az * dt;

        const sp = Math.hypot(gr.vx, gr.vy, gr.vz);
        if (sp > 2000) {
          const cap = 2000 / sp;
          gr.vx *= cap;
          gr.vy *= cap;
          gr.vz *= cap;
        }

        gr.ox += gr.vx * dt;
        gr.oy += gr.vy * dt;
        gr.oz += gr.vz * dt;

        if (f < 0.002 && Math.hypot(gr.ox, gr.oy, gr.oz) < 1.1 && s.mode === "land") {
          gr.ox = gr.oy = gr.oz = gr.vx = gr.vy = gr.vz = 0;
        } else if (dist > 1.2 || f > 0.002) {
          anyMoving = true;
        }
      }

      if (s.mode === "land" && (s.modeT > 2.6 || !anyMoving)) {
        for (let i = 0; i < grains.length; i++) {
          const gr = grains[i];
          gr.ox = gr.oy = gr.oz = gr.vx = gr.vy = gr.vz = 0;
        }
        s.mode = "rest";
        s.active = false;
        propsRef.current.onModeChange?.("rest");
      }
    };

    const tick = (now: number) => {
      rafRef.current = null;
      if (disposed) return;

      const dt = Math.min(0.033, Math.max(0.008, (now - lastTs) / 1000));
      lastTs = now;

      const s = simRef.current;
      if (s.mode !== "rest" || s.night !== s.nightGoal || s.active) {
        stepPhysics(dt);
      } else {
        s.ambientT += dt;
        s.clock += dt * 0.4;
      }

      drawFrame();

      // Keep smooth animation running when flying, landing, shifting sky, or subtle ambient birds
      if (!reducedMotion && (s.mode !== "rest" || s.night !== s.nightGoal || s.active)) {
        rafRef.current = window.requestAnimationFrame(tick);
      }
    };

    const scheduleTick = () => {
      if (disposed || rafRef.current !== null) return;
      lastTs = performance.now();
      rafRef.current = window.requestAnimationFrame(tick);
    };
    wakeRef.current = scheduleTick;

    // Gentle ambient drift interval when at rest (low CPU, skips headless screenshot stall)
    const isTestHash = /#(test|probe)\b/i.test(window.location.hash);
    let ambientTimer: number | null = null;
    if (!reducedMotion && !isTestHash) {
      ambientTimer = window.setInterval(() => {
        if (simRef.current.mode === "rest" && rafRef.current === null && !disposed) {
          simRef.current.ambientT += 0.08;
          simRef.current.clock += 0.03;
          drawFrame();
        }
      }, 90);
    }

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      simRef.current.ptrX = e.clientX - rect.left;
      simRef.current.ptrY = e.clientY - rect.top;
      simRef.current.ptrAge = 0;
      if (simRef.current.mode === "fly") scheduleTick();
    };

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("[data-flock-control]")) return;
      const rect = canvas.getBoundingClientRect();
      simRef.current.ptrX = e.clientX - rect.left;
      simRef.current.ptrY = e.clientY - rect.top;
      simRef.current.ptrAge = 0;
      if (simRef.current.mode === "fly") {
        simRef.current.strike = 1;
        scheduleTick();
      }
    };

    canvas.addEventListener("pointermove", onPointerMove);
    wrap.addEventListener("pointerdown", onPointerDown);

    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    resize();
    document.fonts?.ready?.then(() => {
      if (!disposed) resize();
    });

    // Expose deterministic verification handle on #test / #probe
    if (isTestHash) {
      (window as unknown as Record<string, unknown>).__flock = {
        fly: (shape?: FlockShapeId, worldName?: FlockWorldId) => {
          if (worldName && FLOCK_WORLDS[worldName]) {
            propsRef.current.onWorldChange?.(worldName);
          }
          if (shape && FLOCK_SHAPES.some((s) => s.id === shape)) {
            propsRef.current.onShapeChange?.(shape);
          }
          simRef.current.mode = "fly";
          simRef.current.modeT = 0;
          simRef.current.active = true;
          propsRef.current.onModeChange?.("fly");
          drawFrame();
        },
        land: () => {
          simRef.current.mode = "land";
          simRef.current.modeT = 0;
          simRef.current.active = true;
          propsRef.current.onModeChange?.("land");
          drawFrame();
        },
        advance: (sec: number) => {
          const steps = Math.max(1, Math.round(sec * 30));
          for (let i = 0; i < steps; i++) stepPhysics(1 / 30);
          drawFrame();
        },
        light: (night: boolean) => {
          simRef.current.night = night ? 1 : 0;
          simRef.current.nightGoal = night ? 1 : 0;
          propsRef.current.onLightChange?.(night);
          drawFrame();
        },
        strike: (nx = 0.5, ny = 0.45) => {
          simRef.current.ptrX = sizeRef.current.w * nx;
          simRef.current.ptrY = sizeRef.current.h * ny;
          simRef.current.ptrAge = 0;
          simRef.current.strike = 1;
          stepPhysics(1 / 30);
          drawFrame();
        },
        state: () => ({
          mode: simRef.current.mode,
          world: propsRef.current.worldId,
          shape: propsRef.current.shapeId,
          night: simRef.current.night,
          grains: grainsRef.current.length,
        }),
      };
    }

    return () => {
      disposed = true;
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (ambientTimer !== null) window.clearInterval(ambientTimer);
      ro.disconnect();
      canvas.removeEventListener("pointermove", onPointerMove);
      wrap.removeEventListener("pointerdown", onPointerDown);
      if (isTestHash) {
        delete (window as unknown as Record<string, unknown>).__flock;
      }
    };
  }, []);

  return (
    <div
      ref={wrapRef}
      className="flock-stage-wrap"
      data-night={isNight ? "true" : "false"}
    >
      <canvas ref={canvasRef} className="flock-canvas" />
      {world.ground !== "none" && (
        <svg
          className="flock-ground-svg"
          viewBox={`0 0 ${stageSize.w} ${stageSize.h}`}
          preserveAspectRatio="xMidYMax slice"
          aria-hidden="true"
          dangerouslySetInnerHTML={{ __html: groundSvgMarkup }}
        />
      )}
    </div>
  );
}
