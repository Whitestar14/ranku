import React from "react";
import type { SearchError } from "@/hooks/useMediaSearch";
import { PixelWake } from "@/components/pixel/PixelWake";
import { PixelIcon } from "@/components/pixel/PixelIcon";
import { Button } from "@ui/Button";
import { useStore } from "@/store/useStore";

const PANE =
  "h-full min-h-40 flex flex-col items-center justify-center gap-2 px-6 text-center";

export const SearchLoadingPane: React.FC = () => {
  const isDark = useStore((s) => s.theme?.isDark ?? true);

  return (
    <div className={`${PANE} text-muted`}>
      <PixelWake
        char="R"
        cell={8}
        label="Searching"
        mono={isDark}
        className="text-text"
      />
      <span className="text-footnote">Searching…</span>
    </div>
  );
};

export const SearchErrorPane: React.FC<{
  error: SearchError;
  onRetry: () => void;
}> = ({ error, onRetry }) => {
  const offline = error.kind === "offline";

  return (
    <div className={PANE} title={error.detail}>
      <span className="text-subheadline font-semibold text-text">
        {offline ? "Oops! no connection" : "Search is unavailable"}
      </span>
      <span className="max-w-65 text-caption-1 leading-relaxed text-muted">
        {offline
          ? "You are offline. Reconnect to the internet to use Search."
          : "No answer from the provider. Try again in a moment."}
      </span>
      <Button variant="gray" size="md" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
};

export const SearchEmptyPane: React.FC<{
  query: string;
  sourceLabel: string;
}> = ({ query, sourceLabel }) => (
  <div className={PANE}>
    <PixelIcon name="search" size={22} className="text-muted opacity-60" />
    <span className="text-subheadline font-semibold text-text">
      Nothing found
    </span>
    <span className="max-w-[260px] text-caption-1 leading-relaxed text-muted">
      No match for <span className="font-medium text-text">“{query}”</span> on{" "}
      {sourceLabel}.
    </span>
  </div>
);

export const SearchIdlePane: React.FC = () => (
  <div className={`${PANE} text-muted select-none`}>
    <PixelIcon name="image" size={26} className="opacity-25" />
    <span className="text-footnote font-medium text-text">Find a poster</span>
    <span className="max-w-[240px] text-caption-1 leading-relaxed">
      Search any anime, manga or a character, then tap a result to add it to
      your collection.
    </span>
  </div>
);
