import React from "react";
import { ChevronDown } from "lucide-react";
import { PixelText } from "@/components/pixel/PixelText";

export const DockHeader: React.FC<{
  title: string;
  onCollapse: () => void;
  /** Trailing controls, e.g. the Library's Stash/Search switch. */
  children?: React.ReactNode;
}> = ({ title, onCollapse, children }) => (
  <div className="border-hairline flex h-12 shrink-0 items-center justify-between gap-3 border-b pr-1 pl-5 select-none sm:pr-2">
    <div
      className="flex min-w-0 flex-1 cursor-pointer items-center gap-4"
      onClick={onCollapse}
    >
      <span className="min-w-0 flex-1 overflow-hidden" title={title}>
        <PixelText text={title} height={14} fit className="text-text block" />
      </span>
      {children}
    </div>

    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onCollapse();
      }}
      className="text-muted hover:text-text hover:bg-hover flex shrink-0 items-center justify-center rounded-full p-1.5 transition-colors"
      title="Collapse dock"
      aria-label="Collapse dock"
    >
      <ChevronDown size={20} />
    </button>
  </div>
);
