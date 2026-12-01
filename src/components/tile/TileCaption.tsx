import React, { useEffect, useRef, useState } from "react";
import type { LabelAlign } from "@/types";

/** Caption type, scaled against the artwork box rather than the window. */
const captionType = (scale: number): React.CSSProperties => ({
  fontSize: `clamp(${(9 * scale).toFixed(1)}px, ${(9 * scale).toFixed(1)}cqi, ${(22 * scale).toFixed(1)}px)`,
  lineHeight: 1.12,
  fontWeight: 700,
  letterSpacing: "-0.01em",
  textShadow: "0 1px 3px rgba(0, 0, 0, 0.65)",
  whiteSpace: "pre-wrap",
  overflowWrap: "anywhere",
});

export const TileCaption: React.FC<{
  text: string;
  align: LabelAlign;
  /** Multiplier on the caption's own type scale. */
  scale?: number;
  onCommit: (text: string) => void;
}> = ({ text, align, scale = 1, onCommit }) => {
  const type = captionType(scale);
  const hasText = text.trim().length > 0;
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(text);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!isEditing) setDraft(text);
  }, [text, isEditing]);

  useEffect(() => {
    if (isEditing) inputRef.current?.select();
  }, [isEditing]);

  const commit = () => {
    setIsEditing(false);
    const next = draft.trim();
    if (next !== text) onCommit(next);
  };

  const stop = (event: React.SyntheticEvent) => event.stopPropagation();

  return (
    <div
      className="absolute inset-x-0 bottom-0 z-6 flex items-end px-1.5 pb-1.5"
      style={{
        /* The scrim exists to make text readable. With no title yet only a
           small affordance is drawn, so the empty caption does not cover the
           artwork (or the part of it that can be dragged to pan). */
        background: hasText
          ? "linear-gradient(to top, rgba(0, 0, 0, 0.85) 0%, rgba(0, 0, 0, 0.55) 48%, rgba(0, 0, 0, 0) 100%)"
          : "transparent",
        paddingTop: hasText ? "46%" : 0,
      }}
      onPointerDown={stop}
      onClick={stop}
      onDoubleClick={stop}
      onContextMenu={stop}
    >
      <div className="relative w-full min-w-0">
        {/* The caption stays in the flow while it is edited, with the field laid
            exactly over it: the box never grows, so the text does not lift off
            the bottom of the artwork when the editor opens. */}
        <span
          aria-hidden={isEditing || undefined}
          className="block text-white"
          style={{
            ...type,
            textAlign: align,
            display: "-webkit-box",
            WebkitBoxOrient: "vertical",
            WebkitLineClamp: 3,
            overflow: "hidden",
            /* It holds the box the field is laid over; nothing of it shows. */
            visibility: isEditing ? "hidden" : undefined,
          }}
        >
          {text || <span className="opacity-70">Add title</span>}
        </span>

        {isEditing ? (
          <textarea
            ref={inputRef}
            value={draft}
            rows={1}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={commit}
            onKeyDown={(event) => {
              event.stopPropagation();
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                event.currentTarget.blur();
              }
              if (event.key === "Escape") {
                setDraft(text);
                setIsEditing(false);
              }
            }}
            placeholder="Title"
            aria-label="Poster caption"
            className="absolute inset-0 h-full w-full min-w-0 resize-none border-none
                       bg-transparent p-0 text-white outline-none
                       placeholder:text-white/60 focus-visible:focus-ring"
            style={{ ...type, textAlign: align }}
            autoCorrect=""
          />
        ) : (
          <button
            type="button"
            onClick={() => setIsEditing(true)}
            title={text || "Add a title"}
            aria-label={text ? `Caption: ${text}` : "Add a poster caption"}
            className="absolute inset-0 w-full min-w-0 outline-none
                       transition-opacity duration-150 hover:opacity-80
                       focus-visible:focus-ring"
          />
        )}
      </div>
    </div>
  );
};
