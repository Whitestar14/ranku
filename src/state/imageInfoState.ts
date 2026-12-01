import { create } from "zustand";
import type { ImageMeta } from "@/types";

export interface ImageInfoRequest {
  id: string;
  imageSrc: string;
  meta?: ImageMeta;
  createdAt: number;
}

export interface ImageInfoContext {
  /** Collection the image came from, when the opener knows it. */
  collectionName?: string;
  isOnBoard?: boolean;
}

interface ImageInfoState {
  isOpen: boolean;
  /** Kept after closing so the sheet can animate out. */
  item: ImageInfoRequest | null;
  collectionName?: string;
  isOnBoard: boolean;
  open: (request: ImageInfoRequest, context?: ImageInfoContext) => void;
  close: () => void;
}

export const useImageInfoState = create<ImageInfoState>((set) => ({
  isOpen: false,
  item: null,
  collectionName: undefined,
  isOnBoard: true,
  open: (item, context) =>
    set({
      isOpen: true,
      item,
      collectionName: context?.collectionName,
      isOnBoard: context?.isOnBoard ?? true,
    }),
  close: () => set({ isOpen: false }),
}));

export const openImageInfo = (
  request: ImageInfoRequest,
  context?: ImageInfoContext,
) => useImageInfoState.getState().open(request, context);
