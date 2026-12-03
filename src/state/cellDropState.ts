import { create } from "zustand";

export const BOARD_DROP_ZONE = {
  grid: "board-grid",
  tierlist: "board-tier",
} as const;

/** What a surface reports when the pointer is over one of its positions. */
export interface DropTarget {
  /** Overrides the surface's droppable type; a tier label is a row target. */
  type?: string;
  index?: number;
  rowId?: string;
}

export interface CellRegistration {
  /** Selector for the element whose box defines the position. */
  selector: string;
  target: DropTarget;
  /** The position whose landing pulse this is; omit for a target with none. */
  pulseId?: string;
}

export interface DropCellBox {
  /** Position, in the surface's coordinates. */
  left: number;
  top: number;
  width: number;
  height: number;
  target: DropTarget;
  pulseId?: string;
}

interface CellDropState {
  container: HTMLElement | null;
  cells: DropCellBox[] | null;
  /** Index in `cells` under the pointer while something is in flight. */
  over: number | null;
  cacheCells: (
    container: HTMLElement | null,
    registrations: CellRegistration[],
  ) => void;
  setOver: (index: number | null) => void;
  release: () => void;
}

export const useCellDrop = create<CellDropState>((set, get) => ({
  container: null,
  cells: null,
  over: null,

  cacheCells: (container, registrations) => {
    if (!container) return;
    const box = container.getBoundingClientRect();
    const cells: DropCellBox[] = [];
    for (const registration of registrations) {
      const node = container.querySelector<HTMLElement>(registration.selector);
      if (!node) continue;
      const rect = node.getBoundingClientRect();
      cells.push({
        left: rect.left - box.left,
        top: rect.top - box.top,
        width: rect.width,
        height: rect.height,
        target: registration.target,
        pulseId: registration.pulseId,
      });
    }
    set({ container, cells, over: null });
  },

  setOver: (index) => {
    if (get().over !== index) set({ over: index });
  },

  release: () => {
    const { container, cells, over } = get();
    if (!container && !cells && over === null) return;
    set({ container: null, cells: null, over: null });
  },
}));

export const cellAtPoint = (
  clientX: number,
  clientY: number,
): { cell: DropCellBox; index: number } | null => {
  const { container, cells } = useCellDrop.getState();
  if (!container || !cells) return null;
  const box = container.getBoundingClientRect();
  const x = clientX - box.left;
  const y = clientY - box.top;
  for (let index = 0; index < cells.length; index += 1) {
    const cell = cells[index];
    if (
      x >= cell.left &&
      x <= cell.left + cell.width &&
      y >= cell.top &&
      y <= cell.top + cell.height
    ) {
      return { cell, index };
    }
  }
  return null;
};
