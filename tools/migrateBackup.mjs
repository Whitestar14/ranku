#!/usr/bin/env node
/* eslint-disable no-console -- a CLI reports through the terminal. */
/**
 * Converts a Ranku backup written by an older version into the current schema
 * (v9), so the app's Import accepts it.
 *
 *     node tools/migrate-backup.mjs my-backup.json
 *     node tools/migrate-backup.mjs my-backup.json migrated.json
 *
 * The app itself does not carry migrations: a backup from another version is
 * refused rather than guessed at. This tool is the one place where old field
 * names are understood, which keeps that knowledge out of the running app.
 *
 * The conversion is field-based, so it also reads versions older than the two
 * it was written for: anything it does not recognise falls back to the value a
 * new project would start with.
 */
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

export const SCHEMA_VERSION = 9;

export const DEFAULT_TIER_LABELS = ["S", "A", "B", "C", "D", "F"];
const DEFAULT_TIER_COLORS = [
  "#ff7a90",
  "#ffb37a",
  "#ffe27a",
  "#9be27a",
  "#7ac7ff",
  "#b79bff",
];

const ASPECTS = new Set(["1:1", "3:4", "4:3", "16:9", "9:16"]);
const JUSTIFY = new Set(["left", "center", "right"]);
const SPACING = new Set(["spaced", "tight"]);

const isObject = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const clampInt = (value, min, max, fallback) => {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.round(number)));
};

const bool = (value, fallback) =>
  typeof value === "boolean" ? value : fallback;

const id = (prefix) =>
  `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

const defaultTitle = (type) =>
  type === "tierlist" ? "My Tier List" : type === "list" ? "My List" : "My Ranking";

/* ── Artwork framing ─────────────────────────────────────────────────── */

/**
 * v9 stores framing as `crop: {zoom, x, y}` with the position as percentages
 * from the centre. Older boards stored `objectPosition: "42% 68%"` plus a
 * `zoom`, and before that an `alignment` that only nudged an object-fit.
 */
const cropFrom = (cell) => {
  if (isObject(cell.crop)) {
    return {
      zoom: Math.min(4, Math.max(0.02, Number(cell.crop.zoom) || 1)),
      x: clampInt(cell.crop.x, 0, 100, 50),
      y: clampInt(cell.crop.y, 0, 100, 50),
    };
  }

  const zoom = Number.isFinite(Number(cell.zoom)) ? Number(cell.zoom) : 1;
  let x = 50;
  let y = 50;
  if (typeof cell.objectPosition === "string") {
    const match = /(-?\d+(?:\.\d+)?)%\s+(-?\d+(?:\.\d+)?)%/.exec(
      cell.objectPosition,
    );
    if (match) {
      x = Number(match[1]);
      y = Number(match[2]);
    }
  }

  const isDefault = Math.abs(zoom - 1) < 0.001 && x === 50 && y === 50;
  if (isDefault) return undefined;
  return {
    zoom: Math.min(4, Math.max(0.02, zoom)),
    x: clampInt(x, 0, 100, 50),
    y: clampInt(y, 0, 100, 50),
  };
};

const convertCell = (cell) => {
  if (!isObject(cell)) return null;
  const converted = {
    id: typeof cell.id === "string" && cell.id ? cell.id : id("cell"),
    imageSrc: typeof cell.imageSrc === "string" ? cell.imageSrc : null,
  };
  if (typeof cell.textLabel === "string") converted.textLabel = cell.textLabel;
  if (Number.isFinite(Number(cell.rating))) {
    converted.rating = Math.min(10, Math.max(0, Number(cell.rating)));
  }
  const crop = cropFrom(cell);
  if (crop) converted.crop = crop;
  if (isObject(cell.meta)) converted.meta = cell.meta;
  return converted;
};

/* ── Boards ──────────────────────────────────────────────────────────── */

const imageRadiusFrom = (rank) => {
  const explicit = rank.imageRadius ?? rank.borderRadius;
  if (explicit !== undefined) return clampInt(explicit, 0, 32, 0);
  /* The removed `style` switch: card tiles were rounded, a seamless board
     was not. */
  return rank.style === "card" ? 16 : 0;
};

const normalizeTiers = (rank) => {
  const source = Array.isArray(rank.tiers)
    ? rank.tiers
    : Array.isArray(rank.tierRows)
      ? rank.tierRows
      : [];

  const rows = source.filter(isObject).map((row, index) => ({
    id: typeof row.id === "string" && row.id ? row.id : id("tier"),
    label:
      typeof row.label === "string" && row.label
        ? row.label
        : DEFAULT_TIER_LABELS[index] ?? String(index + 1),
    color:
      typeof row.color === "string" && row.color
        ? row.color
        : DEFAULT_TIER_COLORS[index % DEFAULT_TIER_COLORS.length],
    items: Array.isArray(row.items)
      ? row.items.map(convertCell).filter(Boolean)
      : [],
  }));

  if (rows.length > 0) return rows;

  /* A tier list without rows has nowhere to put anything; give it the set a
     new one opens with. */
  return DEFAULT_TIER_LABELS.map((label, index) => ({
    id: id("tier"),
    label,
    color: DEFAULT_TIER_COLORS[index],
    items: [],
  }));
};

/** The sheet is one value now; an old colour string becomes the kind it described. */
const backgroundOf = (color) => {
  if (color === "transparent") return { kind: "transparent" };
  if (typeof color === "string" && color && color !== "auto") {
    return { kind: "color", color };
  }
  return { kind: "auto" };
};

const convertRank = (rank) => {
  if (!isObject(rank)) return null;
  const type =
    rank.type === "list" || rank.type === "tierlist" ? rank.type : "ranking";

  const base = {
    id: typeof rank.id === "string" && rank.id ? rank.id : id("rank"),
    title:
      typeof rank.title === "string" && rank.title.trim()
        ? rank.title
        : defaultTitle(type),
    type,
    aspectRatio: ASPECTS.has(rank.aspectRatio) ? rank.aspectRatio : "3:4",
    background: backgroundOf(rank.backgroundColor),
    /* `tierCorners` was the old name for the same switch, and a card grid
       implied rounded edges before there was a setting. */
    boardCorners:
      rank.boardCorners === "rounded" ||
      rank.tierCorners === "rounded" ||
      rank.style === "card"
        ? "rounded"
        : "square",
    borderless: bool(rank.borderless, false),
    showNumbers: bool(rank.showNumbers, true),
    showTitle: bool(rank.showTitle, true),
    showDate: bool(rank.showDate, true),
    showWatermark: bool(rank.showWatermark, true),
    imageRadius: imageRadiusFrom(rank),
    imageGap: clampInt(rank.imageGap ?? rank.gap, 0, 32, 0),
    createdAt: Number(rank.createdAt) || Date.now(),
    updatedAt: Number(rank.updatedAt) || Date.now(),
  };

  if (type === "tierlist") {
    return {
      ...base,
      tiers: normalizeTiers(rank),
      rowHeight: clampInt(
        rank.rowHeight ?? rank.tierRowHeight,
        120,
        260,
        120,
      ),
      spacing: SPACING.has(rank.spacing)
        ? rank.spacing
        : SPACING.has(rank.tierSpacing)
          ? rank.tierSpacing
          : "tight",
      justify: JUSTIFY.has(rank.justify)
        ? rank.justify
        : JUSTIFY.has(rank.tierJustify)
          ? rank.tierJustify
          : "left",
    };
  }

  if (type === "list") {
    const cells = Array.isArray(rank.cells)
      ? rank.cells.map(convertCell).filter(Boolean)
      : [];
    const count = clampInt(cells.length, 1, 200, 5);
    while (cells.length < count) cells.push({ id: id("cell"), imageSrc: null });

    return {
      ...base,
      cells: cells.slice(0, count),
      rowHeight: clampInt(rank.rowHeight ?? rank.listRowHeight, 48, 240, 80),
      /* The old field was a pixel inset; the new one is its on/off. */
      imagePadding:
        typeof rank.imagePadding === "boolean"
          ? rank.imagePadding
          : Number(rank.listImagePadding) > 0,
      showScores: bool(rank.showScores, true),
      showImages: bool(rank.showImages, true),
    };
  }

  const config = isObject(rank.grid)
    ? rank.grid
    : isObject(rank.config)
      ? rank.config
      : {};
  const rows = clampInt(config.rows, 1, 50, 3);
  const cols = clampInt(config.cols, 1, 20, 3);
  const cells = Array.isArray(rank.cells)
    ? rank.cells.map(convertCell).filter(Boolean)
    : [];
  const total = rows * cols;
  while (cells.length < total) cells.push({ id: id("cell"), imageSrc: null });

  return {
    ...base,
    grid: { rows, cols },
    cells: cells.slice(0, total),
    /* Only a ranking board has a tile width; the others derive theirs. */
    cellWidth: clampInt(rank.cellWidth, 120, 320, 120),
  };
};

/* ── Workspace ───────────────────────────────────────────────────────── */

/**
 * Converts a parsed backup. Throws when the input is not a Ranku backup or is
 * newer than this tool understands.
 */
export const migrateBackup = (input) => {
  if (!isObject(input) || !isObject(input.ranks)) {
    throw new Error("That file is not a Ranku backup (no `ranks`).");
  }
  const version = Number(input.version) || 0;
  if (version > SCHEMA_VERSION) {
    throw new Error(
      `This backup is version ${version}, newer than this tool (${SCHEMA_VERSION}).`,
    );
  }

  const ranks = {};
  for (const rank of Object.values(input.ranks)) {
    const converted = convertRank(rank);
    if (converted) ranks[converted.id] = converted;
  }

  const inbox = isObject(input.inbox) ? { ...input.inbox } : undefined;
  if (inbox) {
    delete inbox.isDraggingFromDock;
    if (Array.isArray(inbox.collections)) {
      inbox.collections = inbox.collections.filter(isObject).map((col) => ({
        ...col,
        items: Array.isArray(col.items)
          ? col.items.filter(isObject).map((item) => ({
              ...item,
              id: typeof item.id === "string" && item.id ? item.id : id("item"),
              imageSrc: typeof item.imageSrc === "string" ? item.imageSrc : "",
              createdAt: Number(item.createdAt) || Date.now(),
            }))
          : [],
      }));
    }
  }

  const theme = isObject(input.theme) ? { ...input.theme } : undefined;
  if (theme) delete theme.paletteId;

  const preferences = isObject(input.preferences) ? { ...input.preferences } : undefined;
  if (preferences) {
    if (preferences.glassEffects === undefined) {
      preferences.glassEffects = preferences.reduceGlassEffects ? "off" : "auto";
    }
    delete preferences.reduceGlassEffects;
  }

  const activeRankId =
    typeof input.activeRankId === "string" && ranks[input.activeRankId]
      ? input.activeRankId
      : Object.keys(ranks)[0];

  return {
    ...input,
    version: SCHEMA_VERSION,
    activeRankId,
    ranks,
    ...(inbox ? { inbox } : {}),
    ...(theme ? { theme } : {}),
    ...(preferences ? { preferences } : {}),
  };
};

const summarize = (state) => {
  const ranks = Object.values(state.ranks);
  const counts = ranks.reduce((acc, rank) => {
    acc[rank.type] = (acc[rank.type] ?? 0) + 1;
    return acc;
  }, {});
  return `${ranks.length} project(s) — ${Object.entries(counts)
    .map(([type, count]) => `${count} ${type}`)
    .join(", ") || "none"}`;
};

const main = async () => {
  const [, , inputPath, outputPath] = process.argv;
  if (!inputPath) {
    console.error(
      "Usage: node tools/migrate-backup.mjs <backup.json> [output.json]",
    );
    process.exit(1);
  }

  const raw = await readFile(inputPath, "utf8");
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    /* A Zustand backup is sometimes stored as `{state: {...}, version: n}`. */
    throw new Error("That file is not JSON.");
  }
  const payload = isObject(parsed.state) ? parsed.state : parsed;

  const migrated = migrateBackup(payload);
  const target =
    outputPath ??
    path.join(
      path.dirname(inputPath),
      `${path.basename(inputPath, path.extname(inputPath))}.v${SCHEMA_VERSION}.json`,
    );
  await writeFile(target, `${JSON.stringify(migrated, null, 2)}\n`, "utf8");
  console.log(
    `v${Number(payload.version) || "?"} → v${SCHEMA_VERSION}: ${summarize(migrated)}`,
  );
  console.log(`Wrote ${target}`);
};

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
