"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { channelOf, parentOf, pathOf } from "@/content";
import { Engine } from "@/tv/engine";
import { pickLayout, type Fonts, type Layout } from "@/tv/screen";
import type { ButtonId } from "@/tv/room";
import { Sound } from "@/tv/sound";

const setMode = (mode: "tv" | "text") => {
  document.documentElement.dataset.mode = mode;
};

/** The television and every way to control it. Lives in the layout, so it survives navigation. */
export function Tv({ fonts }: { fonts: Fonts }) {
  const pathname = usePathname();
  const router = useRouter();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const soundRef = useRef<Sound | null>(null);
  const pathRef = useRef(pathname);
  const [mode, setModeState] = useState<"tv" | "text">("tv");
  const [layoutName, setLayoutName] = useState<Layout["name"] | null>(null);
  const [soundOn, setSoundOn] = useState(false);

  const go = useCallback(
    (href: string) => {
      if (!href.startsWith("/")) {
        soundRef.current?.click();
        if (href.startsWith("mailto:")) window.location.href = href;
        else window.open(href, "_blank", "noopener");
        return;
      }
      if (href === pathRef.current) return;
      // Change the picture now; the document catches up behind it.
      pathRef.current = href;
      engineRef.current?.setPath(href);
      soundRef.current?.click();
      router.push(href, { scroll: false });
    },
    [router],
  );

  const back = useCallback(() => {
    go(parentOf(pathRef.current).href);
  }, [go]);

  const tune = useCallback((step: number) => go(pathOf(channelOf(pathRef.current) + step)), [go]);

  const power = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    soundRef.current?.click();
    engine.setPower(!engine.on);
    soundRef.current?.setRunning(engine.on);
  }, []);

  const toggleSound = useCallback(() => {
    setSoundOn(soundRef.current?.toggle(engineRef.current?.on ?? false) ?? false);
  }, []);

  const press = useCallback(
    (id: ButtonId) => {
      const engine = engineRef.current;
      if (!engine) return;
      engine.press(id);
      if (id === "power") return power();
      soundRef.current?.click();
      if (id === "sound") return toggleSound();
      if (!engine.on) return power();
      if (id === "menu") back();
      else tune(id === "next" ? 1 : -1);
    },
    [back, power, toggleSound, tune],
  );

  // Browser back and forward, and links followed from the document.
  useEffect(() => {
    pathRef.current = pathname;
    engineRef.current?.setPath(pathname);
  }, [pathname]);

  useEffect(() => {
    const sound = (soundRef.current = new Sound());
    const pick = () => setLayoutName(pickLayout(window.innerWidth, window.innerHeight).name);
    pick();
    window.addEventListener("resize", pick);
    return () => {
      window.removeEventListener("resize", pick);
      sound.dispose();
    };
  }, []);

  // Build the scene. Rebuilt only when the layout changes, e.g. on rotation.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !layoutName || mode === "text") return;
    let cancelled = false;
    let raf = 0;
    let cleanup = () => {};

    const start = async () => {
      // Canvas text needs the font in hand; don't hold the page up for long.
      await Promise.race([
        Promise.all([
          document.fonts.load(`400 40px ${fonts.title}`),
          ...[500, 600].map((w) => document.fonts.load(`${w} 40px ${fonts.text}`)),
        ]),
        new Promise((r) => setTimeout(r, 1500)),
      ]).catch(() => {});
      if (cancelled) return;

      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      let engine: Engine;
      try {
        engine = new Engine({
          canvas,
          layout: pickLayout(window.innerWidth, window.innerHeight),
          fonts,
          path: pathRef.current,
          calm,
          loadImage: async (src) => {
            const img = new Image();
            img.src = src;
            await img.decode();
            return img;
          },
          createCanvas: (width, height) => Object.assign(document.createElement("canvas"), { width, height }),
        });
      } catch {
        // No WebGL: the document underneath is the whole site.
        setMode("text");
        setModeState("text");
        return;
      }
      const again = engineRef.current !== null;
      engineRef.current = engine;

      const resize = () => {
        const { innerWidth: w, innerHeight: h } = window;
        // Sharp on normal screens, capped so a 4K monitor doesn't melt the GPU.
        const ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(4.5e6 / (w * h)));
        engine.resize(w, h, ratio);
      };
      resize();
      window.addEventListener("resize", resize);
      engine.setPower(true);
      soundRef.current?.setRunning(true);
      if (calm || again) engine.settle();

      let last = performance.now();
      const loop = (now: number) => {
        engine.frame((now - last) / 1000);
        last = now;
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);

      const stopInput = bindPointer(canvas, engine, { go, back, tune, press, power });
      cleanup = () => {
        stopInput();
        window.removeEventListener("resize", resize);
        engine.dispose();
      };
    };
    void start();

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      cleanup();
    };
  }, [layoutName, mode, fonts, go, back, tune, press, power]);

  // Keyboard, plus Tab through the real links with the highlight following.
  useEffect(() => {
    if (mode === "text") return;
    const key = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine || e.metaKey || e.ctrlKey || e.altKey) return;
      const { screen } = engine;
      const onControl = (e.target as HTMLElement).closest?.("a, button");
      if (e.key === "Tab") return;
      if (!engine.on) {
        if (!onControl && (e.key === "Enter" || e.key === " " || e.key.startsWith("Arrow"))) power();
        return;
      }
      const move = (d: number) => {
        if (screen.isList) screen.select(d);
        else screen.scrollBy(d * 110 * screen.layout.u);
      };
      const page = screen.layout.h * 0.6;
      switch (e.key) {
        case "ArrowDown": move(1); break;
        case "ArrowUp": move(-1); break;
        case "ArrowRight": tune(1); break;
        case "ArrowLeft": tune(-1); break;
        case "PageDown": screen.scrollBy(page); break;
        case "PageUp": screen.scrollBy(-page); break;
        case "Home": screen.scrollBy(-1e5); break;
        case "End": screen.scrollBy(1e5); break;
        case "Escape": case "Backspace": back(); break;
        case "Enter":
          if (onControl) return;
          if (screen.selected) go(screen.selected);
          break;
        default:
          if (/^[0-5]$/.test(e.key)) { go(pathOf(Number(e.key))); break; }
          return;
      }
      if (onControl && e.key.startsWith("Arrow")) (e.target as HTMLElement).blur();
      e.preventDefault();
      engine.invalidate();
    };
    const focus = (e: FocusEvent) => {
      const engine = engineRef.current;
      const href = (e.target as HTMLElement).getAttribute?.("href");
      if (!engine || !href || !(e.target as HTMLElement).matches(":focus-visible")) return;
      engine.screen.selected = href;
      engine.screen.reveal();
      engine.invalidate();
    };
    window.addEventListener("keydown", key);
    document.addEventListener("focusin", focus);
    return () => {
      window.removeEventListener("keydown", key);
      document.removeEventListener("focusin", focus);
    };
  }, [mode, go, back, tune, power]);

  const switchMode = () => {
    const next = mode === "tv" ? "text" : "tv";
    setMode(next);
    setModeState(next);
    soundRef.current?.setRunning(next === "tv" && (engineRef.current?.on ?? false));
    window.scrollTo(0, 0);
  };

  return (
    <>
      <div className="controls">
        {mode === "tv" && (
          <button
            type="button"
            className="icon"
            onClick={toggleSound}
            aria-label={soundOn ? "Turn sound off" : "Turn sound on"}
            title={soundOn ? "Turn sound off" : "Turn sound on"}
          >
            <Speaker on={soundOn} />
          </button>
        )}
        <button type="button" onClick={switchMode}>
          {mode === "tv" ? "Text version" : "Back to the TV"}
        </button>
      </div>
      {mode === "tv" && (
        <>
          <canvas key={layoutName} ref={canvasRef} className="tv" aria-hidden="true" />
          <div className="remote" role="group" aria-label="Remote">
            <button type="button" onClick={() => press("prev")} aria-label="Previous channel">
              <Icon d="M15 5 7 12l8 7z" />
            </button>
            <button type="button" onClick={() => press("menu")}>
              {parentOf(pathname).label}
            </button>
            <button type="button" onClick={() => press("next")} aria-label="Next channel">
              <Icon d="m9 5 8 7-8 7z" />
            </button>
          </div>
        </>
      )}
    </>
  );
}

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

/** A pixel speaker, matching the one on the TV: waves when on, a cross when off. */
function Speaker({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 16 16" width="32" height="32" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true">
      <path d="M1 6h3v4H1zM4 5h1v6H4zM5 4h1v8H5zM6 3h1v10H6zM7 2h1v12H7z" />
      {on ? (
        <path d="M10 6h1v4h-1zM12 4h1v1h-1zM13 5h1v6h-1zM12 11h1v1h-1z" />
      ) : (
        <path d="M9 5h1v1H9zM14 5h1v1h-1zM10 6h1v1h-1zM13 6h1v1h-1zM11 7h2v2h-2zM10 9h1v1h-1zM13 9h1v1h-1zM9 10h1v1H9zM14 10h1v1h-1z" />
      )}
    </svg>
  );
}

type Actions = {
  go: (href: string) => void;
  back: () => void;
  tune: (step: number) => void;
  press: (id: ButtonId) => void;
  power: () => void;
};

/** Mouse and touch: tap to open, drag to scroll, swipe sideways to change channel. */
function bindPointer(canvas: HTMLCanvasElement, engine: Engine, actions: Actions) {
  const { screen } = engine;
  const toNdc = (e: { clientX: number; clientY: number }) => {
    const r = canvas.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2] as const;
  };
  let start: { x: number; y: number; id: number; scale: number } | null = null;
  let last = { y: 0, t: 0, v: 0 };
  let mode: "tap" | "scroll" | "swipe" = "tap";
  let coast = 0;

  const highlight = (href: string | null) => {
    if (href === screen.selected) return;
    // Menus always keep one row lit; elsewhere the highlight leaves with the pointer.
    if (!href && screen.isList) return;
    screen.selected = href;
    engine.invalidate();
  };

  const down = (e: PointerEvent) => {
    if (!e.isPrimary || e.button !== 0) return;
    cancelAnimationFrame(coast);
    start = { x: e.clientX, y: e.clientY, id: e.pointerId, scale: engine.dragScale };
    last = { y: e.clientY, t: e.timeStamp, v: 0 };
    mode = "tap";
    canvas.setPointerCapture(e.pointerId);
    const hit = engine.hit(...toNdc(e));
    if (hit.kind === "glass" && hit.region) highlight(hit.region.href);
  };

  const move = (e: PointerEvent) => {
    const [x, y] = toNdc(e);
    if (e.pointerType === "mouse") engine.look(x, y);
    if (!start) {
      const hit = engine.hit(x, y);
      const region = hit.kind === "glass" ? hit.region : undefined;
      canvas.style.cursor = region || hit.kind === "button" || !engine.on ? "pointer" : "";
      highlight(region?.href ?? null);
      return;
    }
    if (e.pointerId !== start.id) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (mode === "tap" && Math.hypot(dx, dy) > 9) {
      mode = Math.abs(dx) > Math.abs(dy) * 1.3 ? "swipe" : "scroll";
      highlight(null);
    }
    if (mode === "scroll") {
      const step = (last.y - e.clientY) * start.scale;
      if (screen.scrollBy(step)) engine.invalidate();
      const dt = Math.max(1, e.timeStamp - last.t);
      last = { y: e.clientY, t: e.timeStamp, v: last.v * 0.6 + (step / dt) * 0.4 };
    }
  };

  const up = (e: PointerEvent) => {
    if (!start || e.pointerId !== start.id) return;
    const dx = e.clientX - start.x;
    start = null;
    if (mode === "swipe") {
      if (engine.on && Math.abs(dx) > 45) actions.tune(dx < 0 ? 1 : -1);
      return;
    }
    if (mode === "scroll") {
      let v = e.timeStamp - last.t < 80 ? last.v : 0;
      let then = performance.now();
      const glide = (now: number) => {
        const dt = Math.min(40, now - then);
        then = now;
        v *= Math.exp(-dt / 260);
        if (Math.abs(v) < 0.02 || !screen.scrollBy(v * dt)) return;
        engine.invalidate();
        coast = requestAnimationFrame(glide);
      };
      if (v) coast = requestAnimationFrame(glide);
      return;
    }
    const hit = engine.hit(...toNdc(e));
    if (hit.kind === "button") actions.press(hit.id);
    else if (!engine.on) actions.power();
    else if (hit.kind === "glass" && hit.region) actions.go(hit.region.href);
    else if (hit.kind === "room") actions.back();
  };

  const cancel = () => {
    start = null;
  };

  const wheel = (e: WheelEvent) => {
    if (e.ctrlKey) return;
    e.preventDefault();
    cancelAnimationFrame(coast);
    const unit = e.deltaMode === 1 ? 32 : 1;
    if (screen.scrollBy(e.deltaY * unit)) engine.invalidate();
  };

  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", cancel);
  canvas.addEventListener("wheel", wheel, { passive: false });
  return () => {
    cancelAnimationFrame(coast);
    canvas.removeEventListener("pointerdown", down);
    canvas.removeEventListener("pointermove", move);
    canvas.removeEventListener("pointerup", up);
    canvas.removeEventListener("pointercancel", cancel);
    canvas.removeEventListener("wheel", wheel);
  };
}
