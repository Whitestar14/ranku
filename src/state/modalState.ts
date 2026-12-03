import { create } from "zustand";
import type { GlobalState } from "@/types";

/** An opt-in extra carried by a confirmation, e.g. purging the library. */
export interface ConfirmToggle {
  label: string;
  hint?: string;
  defaultOn?: boolean;
}

/** Visibility flags for the app's dialogs, and the confirm sheet's request */
interface ConfirmRequest {
  isOpen: boolean;
  title: string;
  message: string;
  toggle?: ConfirmToggle;
  onConfirm: (checked: boolean) => void;
}

interface ModalState {
  isExportOpen: boolean;
  isSettingsOpen: boolean;
  isAboutOpen: boolean;
  confirm: ConfirmRequest;
  pendingImport: GlobalState | null;

  openExport: () => void;
  closeExport: () => void;
  openSettings: () => void;
  closeSettings: () => void;
  openAbout: () => void;
  closeAbout: () => void;

  requestConfirm: (
    title: string,
    message: string,
    action: (checked: boolean) => void,
    toggle?: ConfirmToggle,
  ) => void;
  closeConfirm: () => void;
  setPendingImport: (state: GlobalState | null) => void;
}

const emptyConfirm: ConfirmRequest = {
  isOpen: false,
  title: "",
  message: "",
  onConfirm: () => {},
};

export const useModalState = create<ModalState>((set) => ({
  isExportOpen: false,
  isSettingsOpen: false,
  isAboutOpen: false,
  confirm: emptyConfirm,
  pendingImport: null,

  openExport: () => set({ isExportOpen: true }),
  closeExport: () => set({ isExportOpen: false }),
  openSettings: () => set({ isSettingsOpen: true }),
  closeSettings: () => set({ isSettingsOpen: false }),
  openAbout: () => set({ isAboutOpen: true }),
  closeAbout: () => set({ isAboutOpen: false }),

  requestConfirm: (title, message, action, toggle) =>
    set({
      confirm: {
        isOpen: true,
        title,
        message,
        toggle,
        onConfirm: (checked) => {
          action(checked);
          set({ confirm: emptyConfirm });
        },
      },
    }),
  closeConfirm: () => set({ confirm: emptyConfirm }),
  setPendingImport: (state) => set({ pendingImport: state }),
}));
