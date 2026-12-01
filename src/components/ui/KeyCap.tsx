import React from "react";
import { PixelText } from "@/components/pixel/PixelText";
import { isPixelText } from "@/components/pixel/pixelFont";

/**
 * One key of a shortcut chord. A single glyph the pixel font knows is drawn as
 * pixels, everything else ("⌘", "Esc", "double-click") stays text.
 */
export const KeyCap: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const glyph =
    typeof children === "string" &&
    [...children].length === 1 &&
    isPixelText(children)
      ? children
      : null;

  return (
    <kbd
      className="inline-grid place-items-center min-w-6 h-6 px-1.5 rounded-hairline
                 material-thin text-caption-1 font-medium text-text font-mono"
    >
      {glyph ? <PixelText text={glyph} height={14} /> : children}
    </kbd>
  );
};

/** A whole chord, right-aligned in a settings row or shortcut list. */
export const KeyCaps: React.FC<{ keys: string[] }> = ({ keys }) => (
  <span className="flex shrink-0 items-center justify-center gap-1">
    {keys.map((key) => (
      <KeyCap key={key}>{key}</KeyCap>
    ))}
  </span>
);
