import React, { useCallback } from "react";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "@/store/useStore";
import { selectCells } from "@/store/selectors";
import { ListRow } from "@list/ListRow";
import { selectActiveBoard } from "@/board";
import { BoardAddButton } from "@/components/ui/BoardAddButton";

export const ListView = React.memo(function ListView() {
  const board = useStore(useShallow(selectActiveBoard));
  const cells = useStore(selectCells);

  const addRow = useCallback(() => {
    const count = useStore.getState().ranks[useStore.getState().activeRankId];
    if (!count || count.type !== "list") return;
    useStore.getState().handleInsertCellBelow(count.cells.length - 1);
  }, []);

  if (!board) return null;

  const showsFrame = !board.borderless;

  return (
    <div className="flex flex-col w-full">
      <div data-export-board="" className="flex flex-col w-full">
        <SortableContext
          items={cells.map((c) => c.id)}
          strategy={verticalListSortingStrategy}
        >
          <div
            className={`flex flex-col ${
              board.boardRadius > 0 ? "overflow-hidden" : ""
            } ${showsFrame ? "border border-hairline" : ""}`}
            style={{
              gap: board.isCard ? board.rowGap : undefined,
              borderRadius: board.boardRadius,
            }}
          >
            {cells.map((cell, index) => (
              <ListRow key={cell.id} index={index} data={cell} />
            ))}
          </div>
        </SortableContext>
      </div>

      <BoardAddButton label="Add row" onClick={addRow} />
    </div>
  );
});
