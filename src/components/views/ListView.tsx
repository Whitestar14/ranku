import React from "react";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "@/store/useStore";
import { selectCells } from "@/store/selectors";
import { ListRow } from "@/components/ListRow";
import { selectActiveBoard } from "@/utils/boardStyle";

export const ListView = React.memo(function ListView() {
  const board = useStore(useShallow(selectActiveBoard));
  const cells = useStore(selectCells);

  if (!board) return null;

  /* The frame is part of the table, not of the spacing: giving the rows room or
     a radius must not make the board's edge disappear. Its corners belong to
     the board's own setting — not to a radius no control can reach. */
  const showsFrame = !board.borderless;

  return (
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
            gap: board.isCard ? board.imageGap : undefined,
            borderRadius: board.boardRadius,
          }}
        >
          {cells.map((cell, index) => (
            <ListRow key={cell.id} index={index} data={cell} />
          ))}
        </div>
      </SortableContext>
    </div>
  );
});
