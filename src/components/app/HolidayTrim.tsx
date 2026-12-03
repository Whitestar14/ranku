import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AnimatePresence,
  MotionConfig,
  motion,
  type Variants,
} from "motion/react";

/* -------------------------------------------------------------------------- */
/*  knobs                                                                     */
/* -------------------------------------------------------------------------- */

const LIGHT_COLORS = ["#ff453a", "#ffd60a", "#30d158", "#0a84ff", "#bf5af2"];
const LONE_COLOR = "#ffe9b0";
const STORAGE_KEY = "ranku-holiday-trim";

const U = 2; // css px per art pixel (should be an even number)
const SWAG_TARGET_PX = 210;
const BULBS_PER_SWAG = 4;
const SAG = 24; // droop at the middle of a swag (multiple of U)
const HIDE_Y = 170;

type Level = "on" | "flare" | "off";
type Phase = "idle" | "flare" | "dim" | "warm";

/** n-frame stepped easing*/
const stepEase = (n: number) => (t: number) =>
  Math.min(Math.floor(t * n), n - 1) / (n - 1);

/* -------------------------------------------------------------------------- */
/*  css (steps() everywhere, no smooth interpolation)                          */
/* -------------------------------------------------------------------------- */

const CSS = `
@keyframes hl-sway {
  0%   { transform: translateX(calc(var(--hl-amp) * -1px)); }
  25%  { transform: translateX(0); }
  50%  { transform: translateX(calc(var(--hl-amp) * 1px)); }
  75%  { transform: translateX(0); }
  100% { transform: translateX(calc(var(--hl-amp) * -1px)); }
}
@keyframes hl-twinkle {
  0%, 100% { opacity: 1; }
  50%      { opacity: .5; }
}
.hl-sway    { animation: hl-sway var(--hl-dur) steps(1, end) var(--hl-delay) infinite; }
.hl-twinkle { animation: hl-twinkle var(--hl-tw) steps(1, end) var(--hl-tw-delay) infinite; }
@media (prefers-reduced-motion: reduce) {
  .hl-sway, .hl-twinkle { animation: none; }
}
`;

/* -------------------------------------------------------------------------- */
/*  sprites                                                                   */
/* -------------------------------------------------------------------------- */

const mix = (a: string, b: string, t: number) => {
  const p = (h: string, i: number) =>
    parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  const c = (i: number) =>
    Math.round(p(a, i) * (1 - t) + p(b, i) * t)
      .toString(16)
      .padStart(2, "0");
  return `#${c(0)}${c(1)}${c(2)}`;
};

type Key = "T" | "S" | "B" | "L" | "d";
type Pal = Record<Key, string>;

// T socket dark, S socket mid, B body, L highlight, d shade
const ROWS = [
  "..TTT..",
  "..SSS..",
  ".BBBBd.",
  "BLBBBBd",
  "BLBBBBd",
  "BBBBBBd",
  ".BBBBd.",
  "..BBd..",
  "...d...",
];
const SPRITE_W = 7;
const SPRITE_H = ROWS.length;

const SPRITE_PATHS: Record<Key, string> = (() => {
  const m: Record<Key, string> = { T: "", S: "", B: "", L: "", d: "" };
  ROWS.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch !== ".") m[ch as Key] += `M${x} ${y}h1v1h-1z`;
    }),
  );
  return m;
})();

const rowsToPath = (widths: number[], full: number, y0: number) =>
  widths.map((w, y) => `M${(full - w) / 2} ${y0 + y}h${w}v1h-${w}z`).join("");

const HALO_OUTER = rowsToPath(
  [5, 9, 11, 13, 13, 15, 15, 15, 15, 15, 13, 13, 11, 9, 5],
  15,
  0,
);
const HALO_INNER = rowsToPath([3, 5, 7, 7, 7, 5, 3], 15, 4);
const FLASH_HALO = rowsToPath(
  [7, 11, 13, 15, 17, 17, 19, 19, 19, 19, 19, 19, 19, 17, 17, 15, 13, 11, 7],
  19,
  0,
);
const SPARKLE =
  "M0 5h11v1h-11z M5 0h1v11h-1z M4 4h3v3h-3z M2 2h1v1h-1z M8 2h1v1h-1z M2 8h1v1h-1z M8 8h1v1h-1z";

const DARK = "#101412";
const palettes = (color: string) => {
  const socket = { T: "#1b241f", S: "#46584c" };
  return {
    off: {
      ...socket,
      B: mix(color, DARK, 0.78),
      L: mix(color, DARK, 0.62),
      d: mix(color, DARK, 0.9),
    } as Pal,
    on: {
      ...socket,
      B: color,
      L: mix(color, "#ffffff", 0.7),
      d: mix(color, "#000000", 0.35),
    } as Pal,
    flash: {
      ...socket,
      B: "#ffffff",
      L: "#ffffff",
      d: mix(color, "#ffffff", 0.7),
    } as Pal,
  };
};
const PALETTES: Record<
  string,
  ReturnType<typeof palettes>
> = Object.fromEntries(
  [...LIGHT_COLORS, LONE_COLOR].map((c) => [c, palettes(c)]),
);

const Sprite: React.FC<{ pal: Pal }> = ({ pal }) => (
  <svg
    width={SPRITE_W * U}
    height={SPRITE_H * U}
    viewBox={`0 0 ${SPRITE_W} ${SPRITE_H}`}
    shapeRendering="crispEdges"
    className="absolute left-0 top-0"
  >
    {(Object.keys(SPRITE_PATHS) as Key[]).map((k) => (
      <path key={k} d={SPRITE_PATHS[k]} fill={pal[k]} />
    ))}
  </svg>
);

/* -------------------------------------------------------------------------- */
/*  helpers                                                                   */
/* -------------------------------------------------------------------------- */

const readStored = () => {
  try {
    return localStorage.getItem(STORAGE_KEY) !== "off";
  } catch {
    return true;
  }
};

const persist = (on: boolean) => {
  try {
    if (on) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, "off");
  } catch {
    /* private-mode storage refusal just means it resets next launch */
  }
};

function useViewportWidth() {
  const [w, setW] = useState(() =>
    typeof window === "undefined" ? 1200 : window.innerWidth,
  );
  useEffect(() => {
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setW(window.innerWidth));
    };
    window.addEventListener("resize", on);
    return () => {
      window.removeEventListener("resize", on);
      cancelAnimationFrame(raf);
    };
  }, []);
  return w;
}

const rippleStep = (origin: number, count: number) => {
  const span = Math.max(origin, count - 1 - origin);
  return span ? Math.min(0.04, 0.5 / span) : 0;
};
const warmStep = (count: number) => Math.min(0.04, 0.6 / count);
const WARM_START = 0.3;

/* -------------------------------------------------------------------------- */
/*  snow: low-res canvas, upscaled with no smoothing, ~24fps                   */
/* -------------------------------------------------------------------------- */

interface Flake {
  x: number;
  y: number;
  z: number;
  vy: number;
  ph: number;
  sw: number;
  amp: number;
}

const Snowfall: React.FC<{ active: boolean }> = ({ active }) => {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!active || !canvas) return undefined;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      return undefined;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    let w = 0;
    let h = 0;
    let raf = 0;
    let last = performance.now();
    let acc = 0;

    const resize = () => {
      w = Math.ceil(canvas.clientWidth / U);
      h = Math.ceil(canvas.clientHeight / U);
      canvas.width = w;
      canvas.height = h;
    };

    const spawn = (scatter: boolean): Flake => {
      const z = Math.random();
      return {
        x: Math.random() * w,
        y: scatter
          ? -h * 0.5 + Math.random() * h * 0.85
          : -3 - Math.random() * 10,
        z,
        vy: 10 + z * 22,
        ph: Math.random() * Math.PI * 2,
        sw: 0.4 + Math.random() * 0.8,
        amp: 2 + z * 4,
      };
    };

    resize();
    const count = Math.round(Math.min(70, Math.max(24, w / 8)));
    const flakes = Array.from({ length: count }, () => spawn(true));
    window.addEventListener("resize", resize);

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      acc += Math.min((now - last) / 1000, 0.1);
      last = now;
      if (acc < 1 / 24) return;
      const dt = acc;
      acc = 0;
      if (document.hidden) return;

      const wind = Math.sin(now / 4200) * 4 + Math.sin(now / 1300) * 1.5;
      ctx.clearRect(0, 0, w, h);

      for (const f of flakes) {
        f.ph += dt * f.sw;
        f.x += (wind * (0.3 + f.z) + Math.cos(f.ph) * f.amp) * dt;
        f.y += f.vy * dt;
        if (f.y > h + 2 || f.x < -6 || f.x > w + 6)
          Object.assign(f, spawn(false));

        // three depth tiers x four fade tiers, so alpha never looks smooth
        const tier = f.z < 0.4 ? 0 : f.z < 0.75 ? 1 : 2;
        const base = [0.35, 0.6, 0.95][tier];
        const p = f.y / h;
        const fade = p < 0.5 ? 1 : p < 0.7 ? 0.7 : p < 0.85 ? 0.45 : 0.25;
        ctx.fillStyle = `rgba(255,255,255,${base * fade})`;

        const x = Math.round(f.x);
        const y = Math.round(f.y);
        if (tier === 0) {
          ctx.fillRect(x, y, 1, 1);
        } else if (tier === 1) {
          ctx.fillRect(x, y, 2, 2);
        } else {
          ctx.fillRect(x, y - 1, 1, 3);
          ctx.fillRect(x - 1, y, 3, 1);
        }
      }
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [active]);

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-x-0 top-0 z-[55] h-[260px]"
      style={{ opacity: active ? 1 : 0, transition: "opacity .6s steps(4)" }}
    >
      <canvas
        ref={ref}
        className="h-full w-full"
        style={{ imageRendering: "pixelated" }}
      />
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*  bulb                                                                      */
/* -------------------------------------------------------------------------- */

const BulbBody: React.FC<{
  color: string;
  level: Level;
  delay: number;
  seed: number;
}> = ({ color, level, delay, seed }) => {
  const pal = PALETTES[color];
  const twinkle = {
    "--hl-tw": `${2.2 + ((seed * 7) % 6) * 0.45}s`,
    "--hl-tw-delay": `-${((seed * 13) % 10) * 0.37}s`,
  } as React.CSSProperties;

  return (
    <span
      aria-hidden
      className="relative block"
      style={{ width: SPRITE_W * U, height: SPRITE_H * U }}
    >
      <Sprite pal={pal.off} />

      {/* lit: halo + bright sprite. fades in 3 frames, so it flickers on like a bad bulb */}
      <motion.span
        className="absolute inset-0"
        initial={{ opacity: 0 }}
        animate={{ opacity: level === "off" ? 0 : 1 }}
        transition={{
          delay: level === "flare" ? 0 : delay,
          duration: 0.24,
          ease: stepEase(3),
        }}
      >
        <svg
          width={15 * U}
          height={15 * U}
          viewBox="0 0 15 15"
          shapeRendering="crispEdges"
          className="hl-twinkle absolute"
          style={{ left: -4 * U, top: -2 * U, ...twinkle }}
        >
          <path d={HALO_OUTER} fill={color} fillOpacity={0.16} />
          <path d={HALO_INNER} fill={color} fillOpacity={0.26} />
        </svg>
        <Sprite pal={pal.on} />
      </motion.span>

      {/* click flash: white sprite, big halo, pixel sparkle */}
      <motion.span
        className="pointer-events-none absolute inset-0"
        initial={{ opacity: 0 }}
        animate={{ opacity: level === "flare" ? 1 : 0 }}
        transition={{ duration: 0.12, ease: stepEase(2) }}
      >
        <svg
          width={19 * U}
          height={19 * U}
          viewBox="0 0 19 19"
          shapeRendering="crispEdges"
          className="absolute"
          style={{ left: -6 * U, top: -4 * U }}
        >
          <path d={FLASH_HALO} fill="#fff" fillOpacity={0.5} />
        </svg>
        <Sprite pal={pal.flash} />
        <svg
          width={11 * U}
          height={11 * U}
          viewBox="0 0 11 11"
          shapeRendering="crispEdges"
          className="absolute"
          style={{ left: -2 * U, top: 0 }}
        >
          <path d={SPARKLE} fill="#fff" />
        </svg>
      </motion.span>
    </span>
  );
};

interface BulbSpec {
  i: number;
  x: number;
  y: number;
  color: string;
  cord: number;
  amp: number;
  dur: number;
  swayDelay: number;
}

const garlandV: Variants = {
  hidden: { y: -HIDE_Y },
  // drops in, bounces twice, settles, all in chunky frames
  shown: {
    y: [-HIDE_Y, 8, -4, 0],
    transition: {
      duration: 0.9,
      times: [0, 0.55, 0.8, 1],
      ease: stepEase(8),
      delay: 0.05,
    },
  },
  gone: {
    y: [0, 8, -HIDE_Y],
    transition: { duration: 0.55, times: [0, 0.2, 1], ease: stepEase(6) },
  },
};

const Bulb: React.FC<{
  spec: BulbSpec;
  level: Level;
  delay: number;
  wire: string;
  onPress: (i: number) => void;
}> = ({ spec, level, delay, wire, onPress }) => (
  <div
    className="absolute -translate-x-1/2"
    style={{ left: spec.x, top: spec.y + U }}
  >
    <button
      type="button"
      onClick={() => onPress(spec.i)}
      aria-label="Turn off the holiday lights"
      title="Turn off the holiday lights"
      tabIndex={spec.i === 0 ? 0 : -1}
      className="pointer-events-auto flex flex-col items-center px-2 pb-2 outline-none focus-visible:ring-2 focus-visible:ring-white/60"
    >
      <span
        aria-hidden
        className="block"
        style={{ width: U, height: spec.cord, background: wire }}
      />
      <motion.span
        whileHover={{
          x: [0, 4, -4, 2, 0],
          transition: { duration: 0.5, ease: stepEase(2) },
        }}
        whileTap={{ y: U }}
        className="block"
      >
        <span
          className="hl-sway block"
          style={
            {
              "--hl-amp": spec.amp,
              "--hl-dur": `${spec.dur}s`,
              "--hl-delay": `${spec.swayDelay}s`,
            } as React.CSSProperties
          }
        >
          <BulbBody
            color={spec.color}
            level={level}
            delay={delay}
            seed={spec.i}
          />
        </span>
      </motion.span>
    </button>
  </div>
);

/* -------------------------------------------------------------------------- */
/*  the trim                                                                  */
/* -------------------------------------------------------------------------- */

interface HolidayTrimProps {
  /** pass theme.isDark so the wire stays readable on light boards */
  isDark?: boolean;
}

export const HolidayTrim: React.FC<HolidayTrimProps> = ({ isDark = true }) => {
  const width = useViewportWidth();
  const [isOn, setIsOn] = useState(readStored);
  const [phase, setPhase] = useState<Phase>(() =>
    readStored() ? "warm" : "idle",
  );
  const [origin, setOrigin] = useState(0);
  const [loneFlare, setLoneFlare] = useState(false);
  const [loneX, setLoneX] = useState<number | null>(null);

  const busy = useRef(false);
  const timers = useRef<number[]>([]);
  const later = (ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  const wire = isDark ? "#52695a" : "#34453b";
  const pinColor = isDark ? "#2f4036" : "#1f2c25";
  const pinHi = isDark ? "#7e9a88" : "#5e7a68";

  const { bulbs, wireD, pinD, pinHiD } = useMemo(() => {
    const swags = Math.max(2, Math.round(width / SWAG_TARGET_PX));
    const left = -4;
    const span = (width + 8) / swags;
    const snap = (v: number) => Math.round(v / U) * U;
    const yAt = (px: number) => {
      const s = Math.min(
        swags - 1,
        Math.max(0, Math.floor((px - left) / span)),
      );
      const t = (px - left - s * span) / span;
      return snap(4 * SAG * t * (1 - t));
    };

    let wirePath = "";
    for (let px = left; px < width + 4; px += U) {
      wirePath += `M${px} ${yAt(px)}h${U}v${U}h-${U}z`;
    }

    let pins = "";
    let pinsHi = "";
    for (let s = 0; s <= swags; s++) {
      const px = snap(left + s * span);
      pins += `M${px - 2} -2h4v6h-4z`;
      pinsHi += `M${px - 2} -2h2v2h-2z`;
    }

    const out: BulbSpec[] = [];
    for (let s = 0; s < swags; s++) {
      for (let j = 0; j < BULBS_PER_SWAG; j++) {
        const i = s * BULBS_PER_SWAG + j;
        const t = (j + 0.5) / BULBS_PER_SWAG;
        const x = snap(left + s * span + t * span);
        out.push({
          i,
          x,
          y: yAt(x),
          color: LIGHT_COLORS[(i * 2) % LIGHT_COLORS.length],
          cord: 4 + U * ((i * 37) % 5),
          amp: i % 3 === 0 ? 4 : 2,
          dur: 2.4 + ((i * 17) % 7) * 0.3,
          swayDelay: -((i * 29) % 10) * 0.35,
        });
      }
    }
    return { bulbs: out, wireD: wirePath, pinD: pins, pinHiD: pinsHi };
  }, [width]);

  const count = bulbs.length;
  const warmMsFor = (o: number) =>
    (WARM_START + Math.max(o, count - 1 - o) * warmStep(count) + 0.6) * 1000;

  useEffect(() => {
    if (isOn) {
      busy.current = true;
      later(warmMsFor(0), () => {
        setPhase("idle");
        busy.current = false;
      });
    }
    return () => {
      timers.current.forEach((id) => window.clearTimeout(id));
      timers.current = [];
      busy.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const turnOff = (i: number) => {
    if (busy.current) return;
    busy.current = true;
    setOrigin(i);
    setLoneX(bulbs[i]?.x ?? null);
    setPhase("flare");

    const rippleMs = Math.max(i, count - 1 - i) * rippleStep(i, count) * 1000;
    later(210, () => setPhase("dim"));
    later(210 + rippleMs + 400, () => {
      persist(false);
      setIsOn(false);
      setPhase("idle");
      busy.current = false;
    });
  };

  const turnOn = () => {
    if (busy.current) return;
    busy.current = true;
    const x = loneX ?? width - 28;
    const nearest = bulbs.reduce(
      (best, b) =>
        Math.abs(b.x - x) < Math.abs(bulbs[best].x - x) ? b.i : best,
      0,
    );
    setLoneFlare(true);
    later(200, () => {
      setLoneFlare(false);
      persist(true);
      setOrigin(nearest);
      setIsOn(true);
      setPhase("warm");
    });
    later(200 + warmMsFor(nearest), () => {
      setPhase("idle");
      busy.current = false;
    });
  };

  const step = rippleStep(origin, count);
  const wStep = warmStep(count);
  const levelFor = (i: number): Level =>
    phase === "dim"
      ? "off"
      : phase === "flare" && i === origin
        ? "flare"
        : "on";
  const delayFor = (i: number) =>
    phase === "dim"
      ? Math.abs(i - origin) * step
      : phase === "warm"
        ? WARM_START + Math.abs(i - origin) * wStep
        : 0;

  return (
    <MotionConfig reducedMotion="user">
      <>
        <style>{CSS}</style>

        <Snowfall active={isOn} />

        {/* zero-height anchor under the app bar, clipped on top so the strand retracts behind it */}
        <div
          className="pointer-events-none fixed inset-x-0 top-14 z-[55] h-0"
          style={{ clipPath: "inset(0 0 -400px 0)" }}
        >
          <AnimatePresence>
            {isOn && (
              <motion.div
                key="garland"
                variants={garlandV}
                initial="hidden"
                animate="shown"
                exit="gone"
                className="absolute inset-x-0 top-0"
              >
                <svg
                  aria-hidden
                  width={width}
                  height={SAG + U + 4}
                  shapeRendering="crispEdges"
                  className="absolute left-0 top-0 overflow-visible"
                >
                  <path d={wireD} fill={wire} />
                  <path d={pinD} fill={pinColor} />
                  <path d={pinHiD} fill={pinHi} />
                </svg>

                {bulbs.map((b) => (
                  <Bulb
                    key={b.i}
                    spec={b}
                    level={levelFor(b.i)}
                    delay={delayFor(b.i)}
                    wire={wire}
                    onPress={turnOff}
                  />
                ))}
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {!isOn && (
              <motion.div
                key="lone"
                className="absolute top-0 -translate-x-1/2"
                style={{ left: Math.min(loneX ?? width - 28, width - 16) }}
              >
                <motion.div
                  initial={{ y: -40 }}
                  animate={{
                    y: [-40, 6, -2, 0],
                    transition: {
                      delay: 0.55,
                      duration: 0.6,
                      times: [0, 0.6, 0.8, 1],
                      ease: stepEase(6),
                    },
                  }}
                  exit={{
                    y: -30,
                    transition: { duration: 0.2, ease: stepEase(3) },
                  }}
                >
                  <button
                    type="button"
                    onClick={turnOn}
                    aria-label="Turn the holiday lights back on"
                    title="Turn the holiday lights back on"
                    className="pointer-events-auto flex flex-col items-center px-2 pb-2 outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                  >
                    {/* pinned to the bar's edge like the strand was */}
                    <span
                      aria-hidden
                      className="block"
                      style={{
                        width: 4,
                        height: 4,
                        background: pinColor,
                        marginTop: -2,
                      }}
                    />
                    <span
                      aria-hidden
                      className="block"
                      style={{ width: U, height: 10, background: wire }}
                    />
                    <motion.span
                      whileHover={{
                        x: [0, 4, -4, 2, 0],
                        transition: { duration: 0.5, ease: stepEase(2) },
                      }}
                      whileTap={{ y: U }}
                      className="block"
                    >
                      <span
                        className="hl-sway block"
                        style={
                          {
                            "--hl-amp": 2,
                            "--hl-dur": "3.6s",
                            "--hl-delay": "-1s",
                          } as React.CSSProperties
                        }
                      >
                        <BulbBody
                          color={LONE_COLOR}
                          level={loneFlare ? "flare" : "off"}
                          delay={0}
                          seed={3}
                        />
                      </span>
                    </motion.span>
                  </button>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </>
    </MotionConfig>
  );
};
