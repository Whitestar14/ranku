import { useSyncExternalStore } from "react";

let openId: string | null = null;
const listeners = new Set<() => void>();

const emit = () => {
  for (const listener of listeners) listener();
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const openScorePopover = (id: string) => {
  if (openId === id) return;
  openId = id;
  emit();
};

export const closeScorePopover = (id: string) => {
  if (openId !== id) return;
  openId = null;
  emit();
};

/** True only for the row that currently owns the editor. */
export const useScorePopoverOpen = (id: string) =>
  useSyncExternalStore(
    subscribe,
    () => openId === id,
    () => false,
  );
