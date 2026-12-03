import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion, type Variants } from "motion/react";

/* -------------------------------------------------------------------------- */
/*  knobs                                                                     */
/* -------------------------------------------------------------------------- */

const LIGHT_COLORS = ["#ff453a", "#ffd60a", "#30d158", "#0a84ff", "#bf5af2"];
const STORAGE_KEY = "ranku-holiday-trim";

const SWAG_TARGET_PX = 210; // roughly how wide one drooping swag is
const BULBS_PER_SWAG = 4;
const SAG = 24; // how far the wire droops at the middle of a swag
const HIDE_Y = 170; // how far up the garland travels when it retracts
const WIRE = "#3a4a40";
const GLASS_RADIUS = "50% 50% 50% 50% / 38% 38% 62% 62%";

type Level = "on" | "flare" | "off";
type Phase = "idle" | "flare" | "dim" | "warm";

/* -------------------------------------------------------------------------- */
/*  styles that can't be expressed as tailwind classes                         */
/* -------------------------------------------------------------------------- */

const CSS = `
@keyframes hl-sway {
  0%, 100% { transform: rotate(calc(var(--hl-amp) * -1deg)); }
  50%      { transform: rotate(calc(var(--hl-amp) * 1deg)); }
}
@keyframes hl-twinkle {
  0%, 100% { opacity: 1; }
  40%      { opacity: .78; }
  55%      { opacity: 1; }
  75%      { opacity: .9; }
}
@keyframes hl-lone {
  0%        { box-shadow: 0 0 0 0 rgba(255, 233, 176, .45); }
  70%, 100% { box-shadow: 0 0 0 10px rgba(255, 233, 176, 0); }
}
.hl-sway    { transform-origin: 50% 0; animation: hl-sway var(--hl-dur) ease-in-out var(--hl-delay) infinite; }
.hl-twinkle { animation: hl-twinkle var(--hl-tw) ease-in-out var(--hl-tw-delay) infinite; }
.hl-lone    { animation: hl-lone 2.8s ease-out infinite; }
@media (prefers-reduced-motion: reduce) {
  .hl-sway, .hl-twinkle, .hl-lone { animation: none; }
}
`;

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

/** seconds between neighbouring bulbs going dark, capped so the whole ripple is <= .5s */
const rippleStep = (origin: number, count: number) => {
  const span = Math.max(origin, count - 1 - origin);
  return span ? Math.min(0.04, 0.5 / span) : 0;
};
const warmStep = (count: number) => Math.min(0.04, 0.6 / count);
const WARM_START = 0.3;

/* -------------------------------------------------------------------------- */
/*  snow                                                                      */
/* -------------------------------------------------------------------------- */

interface Flake {
  x: number;
  y: number;
  z: number; // 0 far, 1 near
  r: number;
  vy: number;
  ph: number;
  sw: number;
  amp: number;
  a: number;
}

const Snowfall: React.FC<{ active: boolean }> = ({ active }) => {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!active || !canvas) return undefined;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return undefined;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = 0;
    let h = 0;
    let raf = 0;
    let last = performance.now();

    const resize = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const spawn = (scatter: boolean): Flake => {
      const z = Math.random();
      const r = 0.6 + z * 2.2;
      return {
        x: Math.random() * w,
        y: scatter ? -h * 0.5 + Math.random() * h * 0.85 : -r * 2 - Math.random() * 20,
        z,
        r,
        vy: 22 + z * 48,
        ph: Math.random() * Math.PI * 2,
        sw: 0.4 + Math.random() * 0.8,
        amp: 4 + z * 10,
        a: 0.25 + z * 0.6,
      };
    };

    resize();
    const count = Math.round(Math.min(90, Math.max(30, w / 16)));
    const flakes = Array.from({ length: count }, () => spawn(true));
    window.addEventListener("resize", resize);

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      if (document.hidden) return;

      const wind = Math.sin(now / 4200) * 9 + Math.sin(now / 1300) * 3;
      ctx.clearRect(0, 0, w, h);

      for (const f of flakes) {
        f.ph += dt * f.sw;
        f.x += (wind * (0.3 + f.z) + Math.cos(f.ph) * f.amp) * dt;
        f.y += f.vy * dt;
        if (f.y > h + 4 || f.x < -20 || f.x > w + 20) Object.assign(f, spawn(false));

        const fade = Math.min(1, Math.max(0, (h - f.y) / (h * 0.55)));
        const a = f.a * fade;

        if (f.z > 0.55) {
          ctx.fillStyle = `rgba(255,255,255,${a * 0.22})`;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r * 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = `rgba(255,255,255,${a})`;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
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
      style={{
        opacity: active ? 1 : 0,
        transition: "opacity .6s ease",
        maskImage: "linear-gradient(to bottom, #000 40%, transparent)",
        WebkitMaskImage: "linear-gradient(to bottom, #000 40%, transparent)",
      }}
    >
      <canvas ref={ref} className="h-full w-full" />
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*  bulb                                                                      */
/* -------------------------------------------------------------------------- */

const LIT: Record<Level, { opacity: number; scale: number }> = {
  on: { opacity: 1, scale: 1 },
  flare: { opacity: 1, scale: 1.35 },
  off: { opacity: 0, scale: 1 },
};

const BulbBody: React.FC<{
  color: string;
  level: Level;
  delay: number;
  seed: number;
}> = ({ color, level, delay, seed }) => {
  const litTransition =
    level === "flare"
      ? { duration: 0.12 }
      : level === "off"
        ? { delay, duration: 0.4 }
        : { delay, duration: 0.5 };

  return (
    <span aria-hidden className="relative flex flex-col items-center">
      {/* socket */}
      <span className="block h-[5px] w-[6px] rounded-b-[2px] rounded-t-[1px] border-t border-[#46584c] bg-[#222d26]" />

      <span className="relative block h-[13px] w-[9px]" style={{ borderRadius: GLASS_RADIUS }}>
        {/* unlit glass */}
        <span
          className="absolute inset-0"
          style={{
            borderRadius: GLASS_RADIUS,
            background: color,
            filter: "brightness(.3) saturate(.7)",
          }}
        />

        {/* lit glass + bloom */}
        <motion.span
          className="absolute inset-0"
          style={{ borderRadius: GLASS_RADIUS }}
          initial={{ opacity: 0, scale: 1 }}
          animate={LIT[level]}
          transition={litTransition}
        >
          <span
            className="hl-twinkle block h-full w-full"
            style={
              {
                borderRadius: GLASS_RADIUS,
                background: `radial-gradient(circle at 38% 32%, #fff 0%, ${color} 42%)`,
                boxShadow: `0 0 8px 1px ${color}, 0 0 22px 5px ${color}88`,
                "--hl-tw": `${2.2 + ((seed * 7) % 6) * 0.45}s`,
                "--hl-tw-delay": `-${((seed * 13) % 10) * 0.37}s`,
              } as React.CSSProperties
            }
          />
        </motion.span>

        {/* white-hot flash when clicked */}
        <motion.span
          className="pointer-events-none absolute -inset-[18px]"
          style={{
            background:
              "radial-gradient(closest-side, #fff 0%, rgba(255,255,255,.55) 20%, transparent 100%)",
          }}
          initial={{ opacity: 0, scale: 0.3 }}
          animate={
            level === "flare" ? { opacity: 0.95, scale: 1.4 } : { opacity: 0, scale: 0.3 }
          }
          transition={{ duration: level === "flare" ? 0.14 : 0.45 }}
        />

        {/* specular dot so it reads as glass in both states */}
        <span className="absolute left-[2px] top-[2px] h-[4px] w-[2px] rounded-full bg-white/45" />
      </span>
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

const swingV: Variants = {
  hidden: (i: number) => ({ rotate: (i % 2 ? 1 : -1) * 18 }),
  shown: (i: number) => ({
    rotate: 0,
    transition: {
      type: "spring",
      stiffness: 55,
      damping: 3.4,
      mass: 0.6,
      delay: 0.15 + (i % 8) * 0.02,
    },
  }),
  gone: (i: number) => ({
    rotate: (i % 2 ? -1 : 1) * 14,
    transition: { duration: 0.3, ease: "easeOut" },
  }),
};

const garlandV: Variants = {
  hidden: { y: -HIDE_Y },
  shown: {
    y: 0,
    transition: { type: "spring", stiffness: 140, damping: 11, mass: 0.9, delay: 0.05 },
  },
  // tiny wind-up dip, then yank
  gone: {
    y: [0, 10, -HIDE_Y],
    transition: { duration: 0.65, times: [0, 0.18, 1], ease: ["easeOut", "easeIn"] },
  },
};

const Bulb: React.FC<{
  spec: BulbSpec;
  level: Level;
  delay: number;
  onPress: (i: number) => void;
}> = ({ spec, level, delay, onPress }) => (
  <div className="absolute -translate-x-1/2" style={{ left: spec.x, top: spec.y }}>
    <button
      type="button"
      onClick={() => onPress(spec.i)}
      aria-label="Turn off the holiday lights"
      title="Turn off the holiday lights"
      tabIndex={spec.i === 0 ? 0 : -1}
      className="hl-sway pointer-events-auto block rounded px-2 pb-2 outline-none focus-visible:ring-2 focus-visible:ring-white/60"
      style={
        {
          "--hl-amp": spec.amp,
          "--hl-dur": `${spec.dur}s`,
          "--hl-delay": `${spec.swayDelay}s`,
        } as React.CSSProperties
      }
    >
      <motion.span
        custom={spec.i}
        variants={swingV}
        whileHover={{ rotate: [0, 9, -6, 3, 0], transition: { duration: 0.7, ease: "easeOut" } }}
        whileTap={{ scale: 0.9 }}
        className="flex flex-col items-center"
        style={{ transformOrigin: "50% 0" }}
      >
        <span aria-hidden className="block w-[1.5px]" style={{ height: spec.cord, background: WIRE }} />
        <BulbBody color={spec.color} level={level} delay={delay} seed={spec.i} />
      </motion.span>
    </button>
  </div>
);

/* -------------------------------------------------------------------------- */
/*  the trim                                                                  */
/* -------------------------------------------------------------------------- */

/**
 * Seasonal garland hanging from the app bar's lower edge. Click any bulb: it
 * flashes, the rest go dark in a ripple, and the whole strand is yanked up
 * behind the bar. One loose bulb stays behind; click it to drop the strand
 * back in.
 */
export const HolidayTrim: React.FC = () => {
  const width = useViewportWidth();
  const [isOn, setIsOn] = useState(readStored);
  const [phase, setPhase] = useState<Phase>(() => (readStored() ? "warm" : "idle"));
  const [origin, setOrigin] = useState(0);
  const [loneFlare, setLoneFlare] = useState(false);

  const busy = useRef(false);
  const timers = useRef<number[]>([]);
  const later = (ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  const { bulbs, path, pins } = useMemo(() => {
    const swags = Math.max(2, Math.round(width / SWAG_TARGET_PX));
    const left = -4;
    const span = (width + 8) / swags;
    const out: BulbSpec[] = [];
    let d = `M ${left} 0`;
    const pinXs: number[] = [];

    for (let s = 0; s < swags; s++) {
      const x0 = left + s * span;
      pinXs.push(x0);
      d += ` Q ${x0 + span / 2} ${2 * SAG} ${x0 + span} 0`;
      for (let j = 0; j < BULBS_PER_SWAG; j++) {
        const i = s * BULBS_PER_SWAG + j;
        const t = (j + 0.5) / BULBS_PER_SWAG;
        out.push({
          i,
          x: x0 + t * span,
          y: 4 * SAG * t * (1 - t), // quadratic bezier with control point at 2*SAG
          color: LIGHT_COLORS[(i * 2) % LIGHT_COLORS.length],
          cord: 5 + ((i * 37) % 9),
          amp: 2.5 + ((i * 13) % 5) * 0.6,
          dur: 3.4 + ((i * 17) % 7) * 0.35,
          swayDelay: -((i * 29) % 10) * 0.4,
        });
      }
    }
    pinXs.push(left + swags * span);
    return { bulbs: out, path: d, pins: pinXs };
  }, [width]);

  const count = bulbs.length;
  const warmMs = (WARM_START + count * warmStep(count) + 0.6) * 1000;

  // first load: let the opening cascade finish before the lights accept clicks
  useEffect(() => {
    if (isOn) {
      busy.current = true;
      later(warmMs, () => {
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
    setLoneFlare(true);
    later(200, () => {
      setLoneFlare(false);
      persist(true);
      setOrigin(count - 1);
      setIsOn(true);
      setPhase("warm");
    });
    later(200 + warmMs, () => {
      setPhase("idle");
      busy.current = false;
    });
  };

  const step = rippleStep(origin, count);
  const wStep = warmStep(count);
  const levelFor = (i: number): Level =>
    phase === "dim" ? "off" : phase === "flare" && i === origin ? "flare" : "on";
  const delayFor = (i: number) =>
    phase === "dim"
      ? Math.abs(i - origin) * step
      : phase === "warm"
        ? WARM_START + (count - 1 - i) * wStep
        : 0;

  return (
    <MotionConfig reducedMotion="user">
      <>
        <style>{CSS}</style>

        <Snowfall active={isOn} />

        {/* zero-height anchor under the app bar; clipped at its top edge so the garland
            retracts *behind* the bar, but glow can spill downward freely */}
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
                  height={SAG + 6}
                  className="absolute left-0 top-0 overflow-visible"
                >
                  <path d={path} fill="none" stroke={WIRE} strokeWidth={1.6} strokeLinecap="round" />
                  {pins.map((x) => (
                    <circle key={x} cx={x} cy={0} r={2.2} fill={WIRE} />
                  ))}
                </svg>

                {bulbs.map((b) => (
                  <Bulb
                    key={b.i}
                    spec={b}
                    level={levelFor(b.i)}
                    delay={delayFor(b.i)}
                    onPress={turnOff}
                  />
                ))}
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {!isOn && (
              <motion.button
                key="lone"
                type="button"
                onClick={turnOn}
                aria-label="Turn the holiday lights back on"
                title="Turn the holiday lights back on"
                className="pointer-events-auto absolute right-3 top-2 grid size-8 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                initial={{ opacity: 0, y: -10, scale: 0.6 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.6, transition: { duration: 0.15 } }}
                transition={{ delay: 0.55, type: "spring", stiffness: 300, damping: 14 }}
                whileHover={{ scale: 1.12, rotate: [0, 8, -5, 0] }}
                whileTap={{ scale: 0.9 }}
              >
                <span aria-hidden className="hl-lone absolute inset-[7px] rounded-full" />
                <BulbBody
                  color="#ffe9b0"
                  level={loneFlare ? "flare" : "off"}
                  delay={0}
                  seed={3}
                />
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      </>
    </MotionConfig>
  );
};