import React from "react";
import { ImagePlus, SquareDashed, Square } from "lucide-react";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { SwatchGroup, type SwatchOption } from "@/components/ui/SwatchGroup";
import {
  Field,
  NumberedSlider,
  SectionHeader,
  SettingsCard,
} from "./SettingsParts";
import type {
  AspectRatio,
  BoardBackground,
  BoardCorners,
  ProjectType,
  TierJustify,
  TierSpacing,
} from "@/types";
import type { BoardPatch } from "@/store/slices/rankSlice";
import { IMAGE_GAP_MAX, IMAGE_RADIUS_MAX, type BoardStyle } from "@/board";

/* The quiet half of the palette: the appearance-driven default, no fill at all,
   and two light / two dark papers. Nothing blue — a blue sheet fights the
   accent instead of framing it. */
const SOFT_BACKGROUNDS = [
  { value: "#ffffff", name: "White" },
  { value: "#efe7da", name: "Sand" },
  { value: "#1c1c1e", name: "Charcoal" },
  { value: "#2b211c", name: "Espresso" },
] as const;

/* The second row is colour with an opinion. */
const VIVID_BACKGROUNDS = [
  { value: "#e11d48", name: "Rose" },
  { value: "#f97316", name: "Tangerine" },
  { value: "#16a34a", name: "Emerald" },
  { value: "#7c3aed", name: "Violet" },
] as const;

/** Not a colour: picking it opens the background image picker. */
const IMAGE_BACKGROUND = "__image__";

/** The one key the whole palette agrees on, so exactly one swatch is ever on. */
const backgroundKey = (background: BoardBackground): string => {
  switch (background.kind) {
    case "auto":
      return "auto";
    case "transparent":
      return "transparent";
    case "image":
      return IMAGE_BACKGROUND;
    case "color":
      return background.color;
  }
};

const TRANSPARENT_SWATCH: React.CSSProperties = {
  backgroundColor: "var(--color-surface)",
  backgroundImage:
    "repeating-conic-gradient(var(--material-hairline) 0% 25%, transparent 0% 50%)",
  backgroundSize: "8px 8px",
};

const AUTO_SWATCH: React.CSSProperties = {
  backgroundImage:
    "linear-gradient(135deg, #1c1c1e 0%, #1c1c1e 49%, #ffffff 51%, #ffffff 100%)",
};

const swatchStyle = (color: string): React.CSSProperties =>
  color === "transparent"
    ? TRANSPARENT_SWATCH
    : color === "auto"
      ? AUTO_SWATCH
      : { backgroundColor: color };

/* ------------------------------------------------------------------ */
/*  Background colour swatch grid                                     */
/* ------------------------------------------------------------------ */

const FIRST_ROW: readonly SwatchOption[] = [
  {
    value: "auto",
    label: "Auto — matches light or dark mode",
    style: swatchStyle("auto"),
    checkColor: "var(--color-text)",
  },
  {
    value: "transparent",
    label: "Transparent",
    style: swatchStyle("transparent"),
    checkColor: "var(--color-text)",
  },
  ...SOFT_BACKGROUNDS.map((color) => ({
    value: color.value,
    label: color.name,
    style: { backgroundColor: color.value },
  })),
];

const SECOND_ROW: readonly SwatchOption[] = [
  ...VIVID_BACKGROUNDS.map((color) => ({
    value: color.value,
    label: color.name,
    style: { backgroundColor: color.value },
  })),
  {
    value: IMAGE_BACKGROUND,
    label: "Background image",
    icon: <ImagePlus size={13} strokeWidth={2.2} aria-hidden />,
  },
];

const KNOWN_BACKGROUNDS = new Set(
  [...FIRST_ROW, ...SECOND_ROW].map((option) => option.value),
);

const BackgroundRow: React.FC<{
  background: BoardBackground;
  onPickImage: () => void;
  onChange: (background: BoardBackground) => void;
}> = ({ background, onPickImage, onChange }) => {
  const key = backgroundKey(background);

  const pick = (next: string) => {
    if (next === IMAGE_BACKGROUND) return onPickImage();
    if (next === "auto" || next === "transparent") {
      return onChange({ kind: next });
    }
    onChange({ kind: "color", color: next });
  };

  return (
    <div className="flex w-full flex-col gap-2.5">
      <SwatchGroup
        columns={6}
        ariaLabel="Background colour"
        options={FIRST_ROW}
        value={key}
        onChange={pick}
      />
      <SwatchGroup
        columns={6}
        ariaLabel="Vivid background colours"
        options={SECOND_ROW}
        value={key}
        onChange={pick}
        custom={{
          label: "Custom background colour",
          value: background.kind === "color" ? background.color : "#000000",
          /* Only a free colour turns the wheel on. A sheet that follows the
             appearance, sits on a picture or wears a swatch is not a custom
             colour, and lighting the wheel beside it was the whole confusion. */
          active:
            background.kind === "color" &&
            !KNOWN_BACKGROUNDS.has(background.color),
          onChange: (color) => onChange({ kind: "color", color }),
        }}
      />
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  Aspect glyph                                                      */
/* ------------------------------------------------------------------ */

const ASPECT_RATIOS: readonly AspectRatio[] = [
  "1:1",
  "3:4",
  "4:3",
  "16:9",
  "9:16",
];
const GLYPH_MAX = 22;

const AspectGlyph: React.FC<{ ratio: AspectRatio; active: boolean }> = ({
  ratio,
  active,
}) => {
  const [w, h] = ratio.split(":").map(Number);
  const scale = GLYPH_MAX / Math.max(w, h);
  return (
    <span
      aria-hidden
      className="block squircle"
      style={{
        width: Math.max(9, Math.round(w * scale)),
        height: Math.max(9, Math.round(h * scale)),
        borderRadius: 4,
        border: `1.5px solid ${
          active ? "var(--color-primary)" : "var(--color-faint)"
        }`,
        backgroundColor: active
          ? "color-mix(in srgb, var(--color-primary) 22%, transparent)"
          : "transparent",
        transition:
          "border-color var(--duration-quick) var(--ease-standard), background-color var(--duration-quick) var(--ease-standard)",
      }}
    />
  );
};

/* ------------------------------------------------------------------ */
/*  Section                                                           */
/* ------------------------------------------------------------------ */

interface AppearanceSectionProps {
  projectType: ProjectType;
  /** Resolved once by the rail, so this panel never re-derives the board. */
  board: BoardStyle;
  background: BoardBackground;
  onPickBackgroundImage: () => void;
  onUpdateRank: (updates: BoardPatch) => void;
}

export const AppearanceSection: React.FC<AppearanceSectionProps> = ({
  projectType,
  board,
  background,
  onPickBackgroundImage,
  onUpdateRank,
}) => {
  const showsArtworkStyle =
    (projectType === "ranking" || projectType === "list") && board.showImages;
  /* A List's aspect ratio belongs with its Images switch, so this panel only
     offers it for a grid. */
  const showsAspectRatio = projectType === "ranking" && board.showImages;

  return (
    <div className="flex flex-col gap-2.5">
      <SectionHeader>Appearance</SectionHeader>

      <SettingsCard className="divide-y divide-hairline">
        {showsAspectRatio && (
          <Field label="Aspect Ratio" value={board.aspectRatio}>
            <SegmentedControl
              value={board.aspectRatio}
              onChange={(val) => onUpdateRank({ aspectRatio: val })}
              options={ASPECT_RATIOS.map((ratio) => ({
                value: ratio,
                label: (
                  <AspectGlyph
                    ratio={ratio}
                    active={board.aspectRatio === ratio}
                  />
                ),
                ariaLabel: `${ratio} aspect ratio`,
              }))}
            />
          </Field>
        )}

        {/* One board-level control for every project type. It shapes the
            surface the items sit on, never the items themselves, so a tier
            sheet can be rounded without every poster in it turning into a
            card. */}
        <Field label="Board Corners">
          <SegmentedControl
            value={board.boardCorners}
            onChange={(val) =>
              onUpdateRank({ boardCorners: val as BoardCorners })
            }
            options={[
              { value: "rounded", label: "Rounded" },
              { value: "square", label: "Square" },
            ]}
          />
        </Field>

        {showsArtworkStyle && (
          <>
            {/* Shapes the artwork only — the board keeps its own corners — so
                it says so. */}
            <NumberedSlider
              label="Image Radius"
              value={board.imageRadius}
              min={0}
              max={IMAGE_RADIUS_MAX}
              step={2}
              suffix="px"
              onChange={(v) => onUpdateRank({ imageRadius: v })}
            />

            <NumberedSlider
              /* A List's gutter separates rows, never artworks; calling it a
                 gap left the two meanings sharing one label. */
              label={projectType === "list" ? "Row Gap" : "Gap"}
              value={projectType === "list" ? board.rowGap : board.gap}
              min={0}
              max={IMAGE_GAP_MAX}
              step={2}
              suffix="px"
              onChange={(v) => onUpdateRank({ imageGap: v })}
            />

            <Field label="Borders">
              <SegmentedControl
                value={board.borderless ? "true" : "false"}
                onChange={(val) => onUpdateRank({ borderless: val === "true" })}
                options={[
                  {
                    value: "false",
                    label: "Visible",
                    icon: <SquareDashed size={14} />,
                  },
                  {
                    value: "true",
                    label: "Hidden",
                    icon: <Square size={14} />,
                  },
                ]}
              />
            </Field>
          </>
        )}

        {projectType === "tierlist" && (
          <>
            <Field label="Alignment">
              <SegmentedControl
                value={board.justify}
                onChange={(val) =>
                  onUpdateRank({ justify: val as TierJustify })
                }
                options={[
                  { value: "left", label: "Left" },
                  { value: "center", label: "Center" },
                  { value: "right", label: "Right" },
                ]}
              />
            </Field>

            <Field label="Image Spacing">
              <SegmentedControl
                value={board.spacing}
                onChange={(val) =>
                  onUpdateRank({ spacing: val as TierSpacing })
                }
                options={[
                  { value: "tight", label: "No Gap" },
                  { value: "spaced", label: "Padded" },
                ]}
              />
            </Field>
          </>
        )}

        <Field label="Background">
          <BackgroundRow
            background={background}
            onPickImage={onPickBackgroundImage}
            onChange={(next) => onUpdateRank({ background: next })}
          />
        </Field>
      </SettingsCard>
    </div>
  );
};
