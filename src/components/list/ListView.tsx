import React from "react";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "@/store/useStore";
import { selectCells } from "@/store/selectors";
import { ListRow } from "@list/ListRow";
import { selectActiveBoard } from "@/core/board";

export const ListView = React.memo(function ListView() {
  const board = useStore(useShallow(selectActiveBoard));
  const cells = useStore(selectCells);

  if (!board) return null;

  const rowGap = board.rowGap;
  const isStacked = rowGap > 0;
  const showsFrame = !board.borderless && !isStacked;

  return (
    <div className="flex flex-col w-full">
      <div data-export-board="" className="flex flex-col w-full">
        <SortableContext
          items={cells.map((c) => c.id)}
          strategy={verticalListSortingStrategy}
        >
          <div
            className={`flex flex-col ${
              !isStacked && board.boardRadius > 0 ? "overflow-hidden" : ""
            } ${showsFrame ? "border border-hairline" : ""}`}
            style={{
              gap: rowGap || undefined,
              borderRadius: isStacked ? undefined : board.boardRadius,
            }}
          >
            {cells.map((cell, index) => (
              <ListRow key={cell.id} index={index} data={cell} />
            ))}
          </div>
        </SortableContext>
      </div>
    </div>
  );
});
