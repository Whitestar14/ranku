import type { TierRow } from "@/types";
import {
  DEFAULT_TIER_COLORS,
  FALLBACK_TIER_COLOR,
  normalizeTierColor,
} from "@/constants/tierColors";
import { newTierRowId } from "@/utils/storeUtils";

/** Next unused single letter, so a new tier is named sensibly by default. */
export const nextTierLabel = (rows: TierRow[]): string => {
  const used = new Set(rows.map((row) => row.label.trim().toUpperCase()));
  for (let i = 0; i < 26; i++) {
    const letter = String.fromCharCode(65 + i);
    if (!used.has(letter)) return letter;
  }
  return "NEW";
};

/** An empty tier wearing the first palette colour its siblings are not using. */
export const createTierRow = (rows: TierRow[]): TierRow => {
  const used = new Set(rows.map((row) => row.color.toLowerCase()));
  const color =
    DEFAULT_TIER_COLORS.find((candidate) => !used.has(candidate)) ??
    FALLBACK_TIER_COLOR;
  return {
    id: newTierRowId(),
    label: nextTierLabel(rows),
    color: normalizeTierColor(color),
    items: [],
  };
};

/**
 * Grows or trims a tier list to `count` rows. The floor is one: a tier list is
 * its rows, so there is never nothing to draw.
 */
export const resizeTiers = (rows: TierRow[], count: number): TierRow[] => {
  const target = Math.max(1, Math.round(count));
  if (target === rows.length) return rows;
  if (target < rows.length) return rows.slice(0, target);

  const next = [...rows];
  while (next.length < target) next.push(createTierRow(next));
  return next;
};
