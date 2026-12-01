import React from "react";
import { PixelText } from "@/components/pixel/PixelText";
import { MarqueeText } from "@/components/ui/MarqueeText";
import { ProjectActionsMenu } from "./ProjectActionsMenu";

interface ProjectHeaderProps {
  title: string;
  /** The project type's label and tint, resolved by the rail. */
  label: string;
  tint: string;
  TypeIcon: React.ElementType;
  isRenaming: boolean;
  draftTitle: string;
  titleInputRef: React.RefObject<HTMLInputElement | null>;
  onDraftTitleChange: (value: string) => void;
  onStartRename: () => void;
  onCommitRename: () => void;
  onCancelRename: () => void;
  onClearAll: () => void;
  onDeleteProject: () => void;
  canDelete: boolean;
}

/** The rail's identity block: type, name, and the project's overflow menu. */
export const ProjectHeader: React.FC<ProjectHeaderProps> = ({
  title,
  label,
  tint,
  TypeIcon,
  isRenaming,
  draftTitle,
  titleInputRef,
  onDraftTitleChange,
  onStartRename,
  onCommitRename,
  onCancelRename,
  onClearAll,
  onDeleteProject,
  canDelete,
}) => (
  <div className="flex shrink-0 items-center gap-2 border-b border-hairline bg-rail px-2.5 py-2.5">
    <span
      className="grid h-8 w-8 shrink-0 place-items-center rounded-[9px] squircle"
      style={{
        backgroundColor: `color-mix(in srgb, ${tint} 18%, transparent)`,
        color: tint,
      }}
    >
      <TypeIcon size={16} strokeWidth={2.1} />
    </span>

    <div className="flex min-w-0 flex-1 flex-col">
      <PixelText
        text={label}
        height={7}
        fit
        className="block text-muted/75"
      />

      <div className="flex min-w-0 items-center gap-1">
        {isRenaming ? (
          <input
            ref={titleInputRef}
            value={draftTitle}
            onChange={(e) => onDraftTitleChange(e.target.value)}
            onBlur={onCommitRename}
            onKeyDown={(e) => {
              if (e.key === "Enter") onCommitRename();
              if (e.key === "Escape") onCancelRename();
            }}
            aria-label="Project name"
            className="-mx-1.5 h-7 min-w-0 flex-1 rounded-chip bg-transparent px-1.5
                       text-headline font-semibold text-text outline-none
                       focus-visible:focus-ring"
          />
        ) : (
          <div className="marquee-host -mx-1.5 flex min-w-0 flex-1 items-center rounded-chip px-1.5">
            <MarqueeText
              text={title}
              className="min-w-0 flex-1 text-headline font-semibold text-text"
            />
          </div>
        )}

        <ProjectActionsMenu
          onRename={onStartRename}
          onClearAll={onClearAll}
          onDelete={onDeleteProject}
          canDelete={canDelete}
        />
      </div>
    </div>
  </div>
);
