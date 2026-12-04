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
        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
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
    className="media-scrim squircle affordance touch-target rounded-tile absolute top-1.5 right-1.5 z-10 flex size-5.5 items-center justify-center transition-transform duration-150 hover:brightness-125 active:scale-95"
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
        className="pointer-events-none absolute inset-0 z-20"
        style={{ background: dropTint(), borderRadius: radius || undefined }}
      />
    )}

    {tile.dropPulse > 0 && (
      <span
        key={tile.dropPulse}
        aria-hidden
        className="drop-land pointer-events-none absolute inset-0 z-30"
        style={{ borderRadius: radius || undefined }}
      />
    )}

    {tile.isSelected && <TileSelectionRing radius={radius} />}
  </>
);
