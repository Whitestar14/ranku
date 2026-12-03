import React from "react";
import { MoreHorizontal } from "lucide-react";
import { AppImage } from "@/components/app/AppImage";
import { TileSelectionRing } from "@tile/TileSelectionRing";
import type { useTile } from "@tile/useTile";
import { dropTint } from "@/core/board";

/** Per-tile schema of the board. */
export type PosterInteraction = ReturnType<typeof useTile>;

/** Interaction state slice the image needs.  */
type PosterImageState = Pick<
  PosterInteraction,
  "hasImage" | "imageRef" | "panHandlers" | "canPan" | "imageStyle"
>;

/** Popover menu slice. */
type PosterMenuState = Pick<PosterInteraction, "isMenuOpen" | "openMenu">;

export const PosterImage: React.FC<{
  tile: PosterImageState;
  src: string;
  /** Rendered in place of the image when the position is empty. */
  fallback?: React.ReactNode;
}> = ({ tile, src, fallback }) => {
  if (!tile.hasImage) return <>{fallback ?? null}</>;

  return (
    <div
      ref={tile.imageRef}
      {...tile.panHandlers}
      className={`absolute inset-0 ${
        tile.panHandlers ? "cursor-grab active:cursor-grabbing" : ""
      }`}
    >
      <AppImage
        src={src}
        alt=""
        decoding="async"
        loading="lazy"
        className="absolute inset-0 h-full w-full object-cover pointer-events-none"
        style={tile.imageStyle}
      />
    </div>
  );
};

export const PosterMenuButton: React.FC<{
  tile: PosterMenuState;
  label: string;
  iconSize?: number;
}> = ({ tile, label, iconSize = 14 }) => (
  <button
    type="button"
    data-export-hide=""
    aria-label={label}
    aria-haspopup="menu"
    aria-expanded={tile.isMenuOpen}
    onClick={(e) => tile.openMenu(e, e.currentTarget)}
    onDoubleClick={(e) => e.stopPropagation()}
    onPointerDown={(e) => e.stopPropagation()}
    className="absolute right-1.5 top-1.5 z-10 flex items-center justify-center
               size-5.5 media-scrim squircle hover:brightness-125
               active:scale-95 transition-transform duration-150
               affordance touch-target rounded-tile"
  >
    <MoreHorizontal size={iconSize} strokeWidth={2.5} />
  </button>
);

export const PosterDropFeedback: React.FC<{
  tile: PosterInteraction;
  radius?: number;
}> = ({ tile, radius = 0 }) => (
  <>
    {tile.isFileDragOver && (
      <span
        aria-hidden
        className="absolute inset-0 z-20 pointer-events-none"
        style={{ background: dropTint(), borderRadius: radius || undefined }}
      />
    )}

    {tile.dropPulse > 0 && (
      <span
        key={tile.dropPulse}
        aria-hidden
        className="drop-land absolute inset-0 z-30 pointer-events-none"
        style={{ borderRadius: radius || undefined }}
      />
    )}

    {tile.isSelected && <TileSelectionRing radius={radius} />}
  </>
);
