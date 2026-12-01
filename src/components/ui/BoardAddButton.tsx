import React from "react";
import { Plus } from "lucide-react";

export const BoardAddButton: React.FC<{
  label: string;
  onClick: () => void;
}> = ({ label, onClick }) => (
  <div className="flex justify-center pt-4" data-export-hide="">
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="grid h-9 w-9 place-items-center rounded-full border border-hairline
                 text-muted transition-[color,border-color,background-color,transform]
                 duration-150 hover:border-primary/50 hover:bg-hover hover:text-primary
                 active:scale-95 focus-visible:focus-ring"
    >
      <Plus size={16} strokeWidth={2.2} />
    </button>
  </div>
);
