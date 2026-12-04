import { create } from "zustand";
import { useStore } from "@/store/useStore";
import { boardItems } from "@/utils/storeUtils";

interface DuplicateModalStore {
  isOpen: boolean;
  imageSrc: string | null;
  actionToExecute: (() => void) | null;
  confirm: (dontAskAgain: boolean) => void;
  close: () => void;
}

export const useDuplicateModalState = create<DuplicateModalStore>(
  (set, get) => ({
    isOpen: false,
    imageSrc: null,
    actionToExecute: null,
    confirm: (dontAskAgain) => {
      const action = get().actionToExecute;
      if (action) action();
      if (dontAskAgain) {
        useStore.getState().setSkipDuplicateWarning(true);
      }
      set({ isOpen: false, imageSrc: null, actionToExecute: null });
    },
    close: () => set({ isOpen: false, imageSrc: null, actionToExecute: null }),
  }),
);

/** Runs `action` immediately unless the active board already contains `imageSrc`. */
export const checkDuplicateAndProceed = (
  imageSrc: string,
  action: () => void,
) => {
  const state = useStore.getState();
  const activeRank = state.ranks[state.activeRankId];
  if (!activeRank) return;

  if (state.preferences.skipDuplicateWarning) {
    action();
    return;
  }

  const isDuplicate = boardItems(activeRank).some(
    (item) => item.imageSrc === imageSrc,
  );
  if (isDuplicate) {
    useDuplicateModalState.setState({
      isOpen: true,
      imageSrc,
      actionToExecute: action,
    });
  } else {
    action();
  }
};
