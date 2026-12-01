import React from "react";
import { ImagePlus } from "lucide-react";
import { SwatchGroup, type SwatchOption } from "@/components/ui/SwatchGroup";
import type { BoardBackground } from "@/types";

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

/** The sheet's paper: a swatch, a custom colour, or a picture from the library. */
export const BackgroundField: React.FC<{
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
