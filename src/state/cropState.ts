import { create } from "zustand";

export interface CropPlacement {
  zoom: number;
  posX: number;
  posY: number;
}

export interface CropSession extends CropPlacement {
  id: number;
  imageSrc: string;
  aspectRatio: string;
  onSave: (placement: CropPlacement) => void;
  onClose?: () => void;
}

interface CropState {
  session: CropSession | null;
  open: (session: Omit<CropSession, "id">) => void;
  close: () => void;
}

let nextId = 1;

export const useCropState = create<CropState>((set) => ({
  session: null,
  open: (session) => set({ session: { ...session, id: nextId++ } }),
  close: () => set((state) => (state.session ? { session: null } : state)),
}));
