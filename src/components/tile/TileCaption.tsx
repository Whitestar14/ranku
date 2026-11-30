import React, { useEffect, useRef, useState } from "react";
import type { LabelAlign } from "@/types";

const CAPTION_TYPE: React.CSSProperties = {
  fontSize: "clamp(9px, 9cqi, 22px)",
  lineHeight: 1.12,
  fontWeight: 700,
  letterSpacing: "-0.01em",
  textShadow: "0 1px 3px rgba(0, 0, 0, 0.65)",
  whiteSpace: "pre-wrap",
  overflowWrap: "anywhere",
};

export const TileCaption: React.FC<{
  text: string;
  align: LabelAlign;
  onCommit: (text: string) => void;
}> = ({ text, align, onCommit }) => {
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
        background:
          "linear-gradient(to top, rgba(0, 0, 0, 0.85) 0%, rgba(0, 0, 0, 0.55) 48%, rgba(0, 0, 0, 0) 100%)",
        paddingTop: "46%",
      }}
      onPointerDown={stop}
      onClick={stop}
      onDoubleClick={stop}
      onContextMenu={stop}
    >
      {isEditing ? (
        <textarea
          ref={inputRef}
          value={draft}
          rows={2}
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
          className="w-full min-w-0 resize-none border-none bg-transparent p-0 text-white
                     outline-none placeholder:text-white/60 focus-visible:focus-ring"
          style={{ ...CAPTION_TYPE, textAlign: align }}
        />
      ) : (
        <button
          type="button"
          onClick={() => setIsEditing(true)}
          title={text || "Add a title"}
          aria-label={text ? `Caption: ${text}` : "Add a poster caption"}
          className="w-full min-w-0 text-white outline-none transition-opacity duration-150
                     hover:opacity-80 focus-visible:focus-ring"
          style={{ textAlign: align }}
        >
          <span
            className="block"
            style={{
              ...CAPTION_TYPE,
              display: "-webkit-box",
              WebkitBoxOrient: "vertical",
              WebkitLineClamp: 3,
              overflow: "hidden",
            }}
          >
            {text || <span className="opacity-70">Add title</span>}
          </span>
        </button>
      )}
    </div>
  );
};
