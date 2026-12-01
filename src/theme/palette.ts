import type { BoardBackground } from "@/types";

/* ── Colour reading ─────────────────────────────────────────────────────── */

/** Perceived brightness of `#rrggbb`, 0–255. */
const luminance = (hex: string): number => {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16) || 0;
  const g = parseInt(h.slice(2, 4), 16) || 0;
  const b = parseInt(h.slice(4, 6), 16) || 0;
  return (r * 299 + g * 587 + b * 114) / 1000;
};

/**
 * Whether a swatch reads as light. Higher than `getContrastColor`'s threshold:
 * a checkmark sits on the colour and needs more headroom than text.
 */
export const isLightColor = (hex: string): boolean => luminance(hex) > 160;

export const isDarkColor = (hex: string): boolean => luminance(hex) < 128;

export const getContrastColor = (hex: string) =>
  isDarkColor(hex) ? "#ffffff" : "#000000";

export const accentForeground = (hex: string | undefined) => {
  if (!hex || !/^#[0-9a-f]{6}$/i.test(hex)) return "#ffffff";
  return luminance(hex) >= 186 ? "#000000" : "#ffffff";
};

export const autoBoardBackground = (isDark: boolean): string =>
  isDark ? "#1c1c1e" : "#ffffff";

/* ── Board palette ─────────────────────────────────────────────────────── */

/** The ink and shade a board paints its own chrome with. */
export interface BoardInk {
  "--board-ink": string;
  "--board-muted": string;
  "--board-hairline": string;
  "--board-layer": string;
  "--board-layer-hover": string;
  "--board-chip": string;
}

export interface BoardPalette {
  sheet: string | null;
  image: { src: string; x: number; y: number; zoom: number } | null;
  ink: BoardInk;
}

const mix = (ink: string, amount: number) =>
  `color-mix(in srgb, ${ink} ${amount}%, transparent)`;

const paintInk = (paint: string): BoardInk => {
  const ink = isDarkColor(paint) ? "#ffffff" : "#000000";
  return {
    "--board-ink": ink,
    "--board-muted": mix(ink, 62),
    "--board-hairline": mix(ink, 14),
    "--board-layer": mix(ink, 6),
    "--board-layer-hover": mix(ink, 10),
    "--board-chip": mix(ink, 9),
  };
};

/** Mid-tone contrast for pictures. */
const IMAGE_INK: BoardInk = {
  "--board-ink": "#ffffff",
  "--board-muted": "rgba(255, 255, 255, 0.74)",
  "--board-hairline": "rgba(255, 255, 255, 0.2)",
  "--board-layer": "rgba(0, 0, 0, 0.38)",
  "--board-layer-hover": "rgba(0, 0, 0, 0.5)",
  "--board-chip": "rgba(255, 255, 255, 0.16)",
};

/** Uses the app's own colours for transparent backgrounds. */
const THEME_INK: BoardInk = {
  "--board-ink": "var(--color-text)",
  "--board-muted": "var(--color-muted)",
  "--board-hairline": "var(--material-hairline)",
  "--board-layer": "var(--color-surface)",
  "--board-layer-hover": "var(--color-hover)",
  "--board-chip": "var(--color-surface-secondary)",
};

export const boardPalette = (
  background: BoardBackground,
  theme: { isDark?: boolean },
): BoardPalette => {
  switch (background.kind) {
    case "auto": {
      const sheet = autoBoardBackground(theme.isDark ?? true);
      return { sheet, image: null, ink: paintInk(sheet) };
    }
    case "color":
      return {
        sheet: background.color,
        image: null,
        ink: paintInk(background.color),
      };
    case "image":
      return {
        sheet: null,
        image: {
          src: background.src,
          x: background.crop?.x ?? 50,
          y: background.crop?.y ?? 50,
          zoom: background.crop?.zoom ?? 1,
        },
        ink: IMAGE_INK,
      };
    case "transparent":
      return { sheet: null, image: null, ink: THEME_INK };
  }
};
