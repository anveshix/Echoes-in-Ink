import React, { useEffect, useRef } from "react";

interface InkPoint {
  x: number;
  y: number;
  vx: number;
  vy: number;
  speed: number;
  width: number;
}

interface InkRibbon {
  kind: "drag" | "hover" | "drop";
  color: string;
  opacity: number;
  createdAt: number;
  points: InkPoint[];
  radius?: number;
  seed: number;
}

export interface StirInkCoverCanvasProps {
  pigmentColor: string;
  thickness: number;
  settleTrigger: number;
  onInteract?: () => void;
  onSettled?: () => void;
  className?: string;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  const num = Number.parseInt(full, 16);
  if (!Number.isFinite(num)) {
    return `rgba(15, 36, 99, ${alpha})`;
  }
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function mixWithPaper(hex: string, factor: number): string {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  const num = Number.parseInt(full, 16);
  if (!Number.isFinite(num)) return "#e8ecea";
  const r = Math.round(((num >> 16) & 255) * (1 - factor) + 232 * factor);
  const g = Math.round(((num >> 8) & 255) * (1 - factor) + 236 * factor);
  const b = Math.round((num & 255) * (1 - factor) + 234 * factor);
  return `rgb(${r}, ${g}, ${b})`;
}

function darkenHex(hex: string, factor: number): string {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  const num = Number.parseInt(full, 16);
  if (!Number.isFinite(num)) return "#0a163d";
  const r = Math.max(0, Math.round(((num >> 16) & 255) * (1 - factor)));
  const g = Math.max(0, Math.round(((num >> 8) & 255) * (1 - factor)));
  const b = Math.max(0, Math.round((num & 255) * (1 - factor)));
  return `rgb(${r}, ${g}, ${b})`;
}

export function StirInkCoverCanvas({
  pigmentColor,
  thickness,
  settleTrigger,
  onInteract,
  onSettled,
  className = "",
}: StirInkCoverCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const grainCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const ribbonsRef = useRef<InkRibbon[]>([]);
  const activeRibbonRef = useRef<InkRibbon | null>(null);
  const pointerRef = useRef({
    down: false,
    moved: false,
    downX: 0,
    downY: 0,
    lastX: 0,
    lastY: 0,
    lastTime: 0,
    idleTimer: 0,
  });
  const settlingRef = useRef<{
    active: boolean;
    startedAt: number;
    duration: number;
    initialCount: number;
  }>({
    active: false,
    startedAt: 0,
    duration: 1200,
    initialCount: 0,
  });
  const pigmentRef = useRef(pigmentColor);
  const thicknessRef = useRef(thickness);
  const rafRef = useRef<number | null>(null);
  const reducedMotionRef = useRef(false);
  const callbacksRef = useRef({ onInteract, onSettled });
  const sizeRef = useRef({ width: 1, height: 1, dpr: 1 });
  const initialSettleRef = useRef(settleTrigger);
  const hasSeededRef = useRef(false);

  pigmentRef.current = pigmentColor;
  thicknessRef.current = thickness;
  callbacksRef.current = { onInteract, onSettled };

  const startSettle = (durationMs = 1300) => {
    const ribbons = ribbonsRef.current;
    if (ribbons.length === 0) {
      callbacksRef.current.onSettled?.();
      return;
    }
    if (reducedMotionRef.current) {
      ribbonsRef.current = [];
      activeRibbonRef.current = null;
      settlingRef.current.active = false;
      (canvasRef.current as any)?.__stirWake?.();
      callbacksRef.current.onSettled?.();
      return;
    }
    settlingRef.current = {
      active: true,
      startedAt: performance.now(),
      duration: Math.max(450, durationMs),
      initialCount: ribbons.length,
    };
    (canvasRef.current as any)?.__stirWake?.();
  };

  useEffect(() => {
    if (settleTrigger !== initialSettleRef.current) {
      initialSettleRef.current = settleTrigger;
      startSettle(1150);
    }
  }, [settleTrigger]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const mq =
      typeof window !== "undefined" && window.matchMedia
        ? window.matchMedia("(prefers-reduced-motion: reduce)")
        : null;
    reducedMotionRef.current = Boolean(mq?.matches);
    const onMqChange = (e: MediaQueryListEvent) => {
      reducedMotionRef.current = e.matches;
    };
    mq?.addEventListener?.("change", onMqChange);

    const buildPaperGrain = (width: number, height: number) => {
      const off = document.createElement("canvas");
      off.width = Math.max(1, Math.min(640, Math.round(width * 0.5)));
      off.height = Math.max(1, Math.min(480, Math.round(height * 0.5)));
      const octx = off.getContext("2d");
      if (!octx) return;
      const img = octx.createImageData(off.width, off.height);
      const data = img.data;
      let s = 1337;
      const rand = () => {
        s = (s * 16807) % 2147483647;
        return (s - 1) / 2147483646;
      };
      for (let i = 0; i < data.length; i += 4) {
        const n = (rand() - 0.5) * 18;
        data[i] = Math.max(0, Math.min(255, 232 + n));
        data[i + 1] = Math.max(0, Math.min(255, 236 + n));
        data[i + 2] = Math.max(0, Math.min(255, 234 + n));
        data[i + 3] = 28;
      }
      octx.putImageData(img, 0, 0);

      // Subtle cotton rag fibers
      octx.lineWidth = 0.7;
      for (let i = 0; i < 160; i++) {
        const fx = rand() * off.width;
        const fy = rand() * off.height;
        const len = 8 + rand() * 24;
        const ang = rand() * Math.PI;
        octx.strokeStyle =
          i % 3 === 0 ? "rgba(15,36,99,0.032)" : "rgba(255,255,255,0.075)";
        octx.beginPath();
        octx.moveTo(fx, fy);
        octx.lineTo(fx + Math.cos(ang) * len, fy + Math.sin(ang) * len);
        octx.stroke();
      }
      grainCanvasRef.current = off;
    };

    const resize = () => {
      const rect = canvas.parentElement?.getBoundingClientRect();
      const width = Math.max(1, Math.round(rect?.width || window.innerWidth));
      const height = Math.max(1, Math.round(rect?.height || window.innerHeight));
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      sizeRef.current = { width, height, dpr };
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildPaperGrain(width, height);

      // Seed one delicate signature opening ink sweep once so the hero feels alive immediately
      if (!hasSeededRef.current && width > 240 && !reducedMotionRef.current) {
        hasSeededRef.current = true;
        const pts: InkPoint[] = [];
        const steps = 38;
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const x = width * (0.08 + t * 0.84);
          const y =
            height * (0.52 + Math.sin(t * Math.PI * 1.9 - 0.5) * 0.17);
          const prev = pts[pts.length - 1];
          const vx = prev ? x - prev.x : 14;
          const vy = prev ? y - prev.y : -4;
          pts.push({
            x,
            y,
            vx,
            vy,
            speed: Math.hypot(vx, vy),
            width: 14 + Math.sin(t * Math.PI) * 32,
          });
        }
        ribbonsRef.current.push({
          kind: "drag",
          color: pigmentRef.current,
          opacity: 0.28,
          createdAt: performance.now(),
          points: pts,
          seed: 42,
        });
      }
      (canvas as any).__stirWake?.();
    };

    resize();
    const ro =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
    if (ro && canvas.parentElement) ro.observe(canvas.parentElement);
    window.addEventListener("resize", resize);

    const scheduleIdleSettle = () => {
      if (pointerRef.current.idleTimer) {
        window.clearTimeout(pointerRef.current.idleTimer);
      }
      if (reducedMotionRef.current) return;
      pointerRef.current.idleTimer = window.setTimeout(() => {
        if (!pointerRef.current.down && ribbonsRef.current.length > 0) {
          startSettle(1750);
        }
      }, 9000);
    };

    const spawnDrop = (x: number, y: number, color = pigmentRef.current) => {
      const r = 18 + thicknessRef.current * 44;
      ribbonsRef.current.push({
        kind: "drop",
        color,
        opacity: 0.56,
        createdAt: performance.now(),
        points: [{ x, y, vx: 0, vy: 0, speed: 0, width: r }],
        radius: r,
        seed: Math.random() * 1000,
      });
      if (ribbonsRef.current.length > 90) {
        ribbonsRef.current.shift();
      }
      settlingRef.current.active = false;
      scheduleFrame();
      callbacksRef.current.onInteract?.();
      scheduleIdleSettle();
    };

    const drawDrop = (
      r: InkRibbon,
      now: number,
      fadeScale: number
    ) => {
      const pt = r.points[0];
      if (!pt) return;
      const age = Math.max(0, (now - r.createdAt) / 1000);
      const bloom = Math.min(1, age * 2.6 + 0.18);
      const baseR = (r.radius || 32) * (0.45 + 0.72 * bloom);
      const alpha = r.opacity * fadeScale;
      if (alpha < 0.008) return;

      ctx.save();
      ctx.translate(pt.x, pt.y);

      const grad = ctx.createRadialGradient(0, 0, baseR * 0.08, 0, 0, baseR * 1.38);
      grad.addColorStop(0, hexToRgba(r.color, alpha * 0.92));
      grad.addColorStop(0.55, hexToRgba(r.color, alpha * 0.5));
      grad.addColorStop(0.84, hexToRgba(r.color, alpha * 0.14));
      grad.addColorStop(1, hexToRgba(r.color, 0));

      ctx.fillStyle = grad;
      ctx.beginPath();
      const lobes = 18;
      for (let i = 0; i <= lobes; i++) {
        const ang = (i / lobes) * Math.PI * 2;
        const wob =
          1 +
          0.11 * Math.sin(ang * 3 + r.seed) +
          0.07 * Math.cos(ang * 5 - r.seed * 0.7);
        const rx = Math.cos(ang) * baseR * wob;
        const ry = Math.sin(ang) * baseR * wob;
        if (i === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      }
      ctx.closePath();
      ctx.fill();

      // Delicate capillary rim ring
      ctx.strokeStyle = darkenHex(r.color, 0.2);
      ctx.globalAlpha = alpha * 0.32;
      ctx.lineWidth = 1.25;
      ctx.stroke();

      ctx.restore();
    };

    const drawRibbon = (r: InkRibbon, fadeScale: number) => {
      const pts = r.points;
      if (pts.length < 2) return;
      const alpha = r.opacity * fadeScale;
      if (alpha < 0.006) return;

      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      const traceOffsetPath = (offsetMag: number) => {
        ctx.beginPath();
        for (let i = 0; i < pts.length; i++) {
          const p = pts[i];
          const prev = pts[Math.max(0, i - 1)];
          const next = pts[Math.min(pts.length - 1, i + 1)];
          const dx = next.x - prev.x;
          const dy = next.y - prev.y;
          const len = Math.hypot(dx, dy) || 1;
          const nx = -dy / len;
          const ny = dx / len;
          const ox = p.x + nx * offsetMag;
          const oy = p.y + ny * offsetMag;
          if (i === 0) ctx.moveTo(ox, oy);
          else {
            const mx = (pts[i - 1].x + nx * offsetMag + ox) * 0.5;
            const my = (pts[i - 1].y + ny * offsetMag + oy) * 0.5;
            ctx.quadraticCurveTo(pts[i - 1].x + nx * offsetMag, pts[i - 1].y + ny * offsetMag, mx, my);
          }
        }
        const last = pts[pts.length - 1];
        const prev = pts[pts.length - 2];
        const dx = last.x - prev.x;
        const dy = last.y - prev.y;
        const len = Math.hypot(dx, dy) || 1;
        ctx.lineTo(last.x + (-dy / len) * offsetMag, last.y + (dx / len) * offsetMag);
      };

      const avgWidth =
        pts.reduce((acc, p) => acc + p.width, 0) / Math.max(1, pts.length);

      if (r.kind === "hover") {
        // Gentle translucent fluid wake
        ctx.strokeStyle = hexToRgba(r.color, alpha * 0.42);
        ctx.lineWidth = avgWidth * 1.15;
        traceOffsetPath(0);
        ctx.stroke();

        ctx.strokeStyle = hexToRgba(r.color, alpha * 0.25);
        ctx.lineWidth = Math.max(1.2, avgWidth * 0.16);
        traceOffsetPath(avgWidth * 0.34);
        ctx.stroke();
        ctx.restore();
        return;
      }

      // 1. Soft watercolor bleed halo
      ctx.strokeStyle = hexToRgba(r.color, alpha * 0.16);
      ctx.lineWidth = avgWidth * 1.55;
      traceOffsetPath(0);
      ctx.stroke();

      // 2. Primary pigment body
      ctx.strokeStyle = hexToRgba(r.color, alpha * 0.85);
      ctx.lineWidth = avgWidth * 0.92;
      traceOffsetPath(0);
      ctx.stroke();

      // 3. Split-nib / stirred marbling paper-gap threads
      ctx.strokeStyle = mixWithPaper(r.color, 0.78);
      ctx.globalAlpha = alpha * 0.68;
      ctx.lineWidth = Math.max(1.1, avgWidth * 0.09);
      traceOffsetPath(-avgWidth * 0.17);
      ctx.stroke();

      ctx.globalAlpha = alpha * 0.55;
      ctx.lineWidth = Math.max(0.9, avgWidth * 0.065);
      traceOffsetPath(avgWidth * 0.21);
      ctx.stroke();

      // 4. Deep pooled ink vein edge
      ctx.strokeStyle = darkenHex(r.color, 0.25);
      ctx.globalAlpha = alpha * 0.48;
      ctx.lineWidth = Math.max(1.3, avgWidth * 0.075);
      traceOffsetPath(avgWidth * 0.39);
      ctx.stroke();

      // 5. Companion trailing whisper thread
      ctx.strokeStyle = hexToRgba(r.color, alpha * 0.38);
      ctx.globalAlpha = 1;
      ctx.lineWidth = Math.max(1.2, avgWidth * 0.1);
      traceOffsetPath(-avgWidth * 0.56);
      ctx.stroke();

      ctx.restore();
    };

    const needsAnimation = (now: number): boolean => {
      if (settlingRef.current.active) return true;
      if (activeRibbonRef.current) return true;
      for (const r of ribbonsRef.current) {
        const ageSec = (now - r.createdAt) / 1000;
        if (r.kind === "hover" && ageSec < 3.9) return true;
        if (r.kind === "drop" && ageSec < 0.85) return true;
      }
      return false;
    };

    let disposed = false;

    const render = (now: number) => {
      rafRef.current = null;
      if (disposed) return;

      const { width, height } = sizeRef.current;
      ctx.clearRect(0, 0, width, height);

      if (grainCanvasRef.current) {
        ctx.save();
        ctx.globalAlpha = 0.85;
        ctx.drawImage(grainCanvasRef.current, 0, 0, width, height);
        ctx.restore();
      }

      let globalFade = 1;
      let visibleCount = ribbonsRef.current.length;
      if (settlingRef.current.active) {
        const elapsed = now - settlingRef.current.startedAt;
        const p = Math.min(1, elapsed / settlingRef.current.duration);
        const eased = 1 - Math.pow(1 - p, 3);
        globalFade = 1 - eased;
        visibleCount = Math.max(
          0,
          Math.ceil(settlingRef.current.initialCount * (1 - eased * 0.85))
        );
        if (p >= 1) {
          ribbonsRef.current = [];
          activeRibbonRef.current = null;
          settlingRef.current.active = false;
          callbacksRef.current.onSettled?.();
        }
      }

      const list = ribbonsRef.current;
      const startIdx = Math.max(0, list.length - visibleCount);
      for (let i = startIdx; i < list.length; i++) {
        const r = list[i];
        const ageSec = (now - r.createdAt) / 1000;
        let ageFade = 1;
        if (r.kind === "hover") {
          ageFade = Math.max(0, 1 - ageSec / 3.8);
        }
        const totalFade = globalFade * ageFade;
        if (totalFade <= 0.005) continue;
        if (r.kind === "drop") drawDrop(r, now, totalFade);
        else drawRibbon(r, totalFade);
      }

      if (list.length > 0 && !settlingRef.current.active) {
        ribbonsRef.current = list.filter(
          (r) => r.kind !== "hover" || (now - r.createdAt) / 1000 < 3.9
        );
      }

      if (needsAnimation(now)) {
        rafRef.current = window.requestAnimationFrame(render);
      }
    };

    const scheduleFrame = () => {
      if (disposed || rafRef.current !== null) return;
      rafRef.current = window.requestAnimationFrame(render);
    };

    // Initial paint (and wake helper exposed via ref for settleTrigger effect)
    scheduleFrame();
    (canvas as any).__stirWake = scheduleFrame;

    const getLocalCoords = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: clientX - rect.left,
        y: clientY - rect.top,
      };
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      const target = e.target as HTMLElement | null;
      if (target && target.closest("button, input, a, select, textarea, header, [data-stir-control]")) {
        return;
      }
      const { x, y } = getLocalCoords(e.clientX, e.clientY);
      pointerRef.current.down = true;
      pointerRef.current.moved = false;
      pointerRef.current.downX = x;
      pointerRef.current.downY = y;
      pointerRef.current.lastX = x;
      pointerRef.current.lastY = y;
      pointerRef.current.lastTime = performance.now();
      settlingRef.current.active = false;
      if (pointerRef.current.idleTimer) {
        window.clearTimeout(pointerRef.current.idleTimer);
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!pointerRef.current.down && target && target.closest("button, input, a, select, textarea, header, [data-stir-control]")) {
        return;
      }
      const { x, y } = getLocalCoords(e.clientX, e.clientY);
      const { width, height } = sizeRef.current;
      if (x < -10 || y < -10 || x > width + 10 || y > height + 10) return;

      const now = performance.now();
      const dx = x - pointerRef.current.lastX;
      const dy = y - pointerRef.current.lastY;
      const dist = Math.hypot(dx, dy);
      if (dist < 4) return;

      const dt = Math.max(8, now - pointerRef.current.lastTime);
      const speed = (dist / dt) * 16;

      if (pointerRef.current.down) {
        if (Math.hypot(x - pointerRef.current.downX, y - pointerRef.current.downY) > 6) {
          pointerRef.current.moved = true;
        }
        const widthBase = 14 + thicknessRef.current * 44;
        const dynamicW = Math.max(
          8,
          Math.min(72, widthBase * (1.28 - Math.min(0.6, speed / 42)))
        );

        if (!activeRibbonRef.current) {
          const ribbon: InkRibbon = {
            kind: "drag",
            color: pigmentRef.current,
            opacity: 0.44 + thicknessRef.current * 0.26,
            createdAt: now,
            points: [
              {
                x: pointerRef.current.lastX,
                y: pointerRef.current.lastY,
                vx: dx,
                vy: dy,
                speed,
                width: dynamicW,
              },
            ],
            seed: Math.random() * 1000,
          };
          activeRibbonRef.current = ribbon;
          ribbonsRef.current.push(ribbon);
          if (ribbonsRef.current.length > 90) ribbonsRef.current.shift();
          callbacksRef.current.onInteract?.();
        }
        activeRibbonRef.current.points.push({
          x,
          y,
          vx: dx,
          vy: dy,
          speed,
          width: dynamicW,
        });
        if (activeRibbonRef.current.points.length > 140) {
          const split = activeRibbonRef.current;
          activeRibbonRef.current = {
            kind: "drag",
            color: pigmentRef.current,
            opacity: split.opacity,
            createdAt: now,
            points: split.points.slice(-2),
            seed: split.seed,
          };
          ribbonsRef.current.push(activeRibbonRef.current);
        }
        scheduleFrame();
      } else if (!reducedMotionRef.current) {
        const last = ribbonsRef.current[ribbonsRef.current.length - 1];
        if (
          last &&
          last.kind === "hover" &&
          now - last.createdAt < 260 &&
          last.points.length < 18
        ) {
          last.points.push({
            x,
            y,
            vx: dx,
            vy: dy,
            speed,
            width: 14 + thicknessRef.current * 14,
          });
        } else {
          ribbonsRef.current.push({
            kind: "hover",
            color: pigmentRef.current,
            opacity: 0.12,
            createdAt: now,
            points: [
              { x: pointerRef.current.lastX, y: pointerRef.current.lastY, vx: dx, vy: dy, speed, width: 16 },
              { x, y, vx: dx, vy: dy, speed, width: 16 + thicknessRef.current * 12 },
            ],
            seed: Math.random() * 100,
          });
          if (ribbonsRef.current.length > 90) ribbonsRef.current.shift();
        }
        scheduleFrame();
      }

      pointerRef.current.lastX = x;
      pointerRef.current.lastY = y;
      pointerRef.current.lastTime = now;
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!pointerRef.current.down) return;
      const { x, y } = getLocalCoords(e.clientX, e.clientY);
      const wasMoved = pointerRef.current.moved;
      pointerRef.current.down = false;
      activeRibbonRef.current = null;
      if (!wasMoved) {
        spawnDrop(x, y);
      } else {
        scheduleIdleSettle();
      }
    };

    const host = canvas.parentElement || canvas;
    host.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);

    // Expose inspection hook when #test or #probe hash is set
    const maybeExposeTestHook = () => {
      if (
        typeof window !== "undefined" &&
        /#(test|probe)\b/i.test(window.location.hash)
      ) {
        (window as any).__ink = {
          stroke: (
            x0: number,
            y0: number,
            x1: number,
            y1: number,
            steps = 20
          ) => {
            const pts: InkPoint[] = [];
            for (let i = 0; i <= steps; i++) {
              const t = i / steps;
              pts.push({
                x: x0 + (x1 - x0) * t,
                y: y0 + (y1 - y0) * t,
                vx: (x1 - x0) / steps,
                vy: (y1 - y0) / steps,
                speed: Math.hypot(x1 - x0, y1 - y0) / steps,
                width: 18 + thicknessRef.current * 36,
              });
            }
            ribbonsRef.current.push({
              kind: "drag",
              color: pigmentRef.current,
              opacity: 0.34,
              createdAt: performance.now(),
              points: pts,
              seed: 7,
            });
            scheduleFrame();
            callbacksRef.current.onInteract?.();
          },
          drop: (x: number, y: number) => spawnDrop(x, y),
          settle: (ms = 600) => startSettle(ms),
          state: () => ({
            ribbons: ribbonsRef.current.length,
            settling: settlingRef.current.active,
            pigment: pigmentRef.current,
            thickness: thicknessRef.current,
          }),
        };
      }
    };
    maybeExposeTestHook();
    window.addEventListener("hashchange", maybeExposeTestHook);

    return () => {
      disposed = true;
      delete (canvas as any).__stirWake;
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (pointerRef.current.idleTimer) {
        window.clearTimeout(pointerRef.current.idleTimer);
      }
      ro?.disconnect();
      window.removeEventListener("resize", resize);
      host.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);
      window.removeEventListener("hashchange", maybeExposeTestHook);
      mq?.removeEventListener?.("change", onMqChange);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`stir-ink-canvas ${className}`}
    />
  );
}
