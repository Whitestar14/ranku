import React from "react";
import { ImageInfoModal } from "@/components/ImageInfoModal";
import { useImageInfoState } from "@/state/imageInfoState";

/**
 * Rendered once at the app root. Board tiles ask for Image Info through
 * `openImageInfo`, so no tile carries a modal of its own.
 */
export const ImageInfoHost: React.FC = () => {
  const isOpen = useImageInfoState((s) => s.isOpen);
  const item = useImageInfoState((s) => s.item);
  const collectionName = useImageInfoState((s) => s.collectionName);
  const isOnBoard = useImageInfoState((s) => s.isOnBoard);
  const close = useImageInfoState((s) => s.close);

  return (
    <ImageInfoModal
      isOpen={isOpen}
      item={item}
      collectionName={collectionName}
      isOnBoard={isOnBoard}
      onClose={close}
    />
  );
};
