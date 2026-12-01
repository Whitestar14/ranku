import React from "react";
import { Plus } from "lucide-react";

/**
 * The small circular "add" affordance. It has no wrapper of its own, so it can
 * sit inline in the board's footer or beside the grid without adding a row.
 */
export const BoardAddButton: React.FC<{
  label: string;
  onClick: () => void;
  className?: string;
}> = ({ label, onClick, className = "" }) => (
  <button
    type="button"
    data-export-hide=""
    onClick={onClick}
    aria-label={label}
    title={label}
    className={`grid h-8 w-8 shrink-0 place-items-center rounded-full border
               transition-[color,border-color,background-color,transform] duration-150
               hover:border-primary/50 hover:bg-hover hover:text-primary
               active:scale-95 focus-visible:focus-ring ${className}`}
    style={{
      borderColor: "var(--board-hairline)",
      color: "var(--board-muted)",
    }}
  >
    <Plus size={15} strokeWidth={2.2} />
  </button>
);
