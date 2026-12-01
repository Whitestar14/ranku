import React, { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { useStore } from "@/store/useStore";
import { useShallow } from "zustand/react/shallow";
import { projectTypeMeta } from "@/constants/projectTypes";
import { BoardBackgroundModal } from "@app/BoardBackgroundModal";
import { resizeTiers } from "@/utils/tierRows";
import { AppearanceSection } from "@/components/settings/AppearanceSection";
import { BoardSettings } from "@/components/settings/SettingsPanel";
import type { SettingsContext } from "@/components/settings/boardSettings";
import { motion as motionPreset } from "@/lib/motion";
import { selectActiveBoard } from "@/board";
import { useFocusTrap } from "@/hooks/useFocusTrap";
import {
  useProjectDeletion,
  type RequestConfirm,
} from "@/hooks/useProjectDeletion";
import { useRailResize } from "./sidebar/useRailResize";
import { ProjectHeader } from "./sidebar/ProjectHeader";
import { RailResizeGrip } from "./sidebar/RailResizeGrip";

export interface ProjectSettingsSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  requestConfirm: RequestConfirm;
}

const isMobileViewport = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(max-width: 767px)").matches;

export const ProjectSettingsSidebar: React.FC<ProjectSettingsSidebarProps> = ({
  isOpen,
  onClose,
  requestConfirm,
}) => {
  const project = useStore(
    useShallow((s) => {
      const rank = s.ranks[s.activeRankId];
      return rank
        ? {
            id: rank.id,
            title: rank.title,
            type: rank.type,
            grid: rank.type === "ranking" ? rank.grid : null,
            cellCount: rank.type === "tierlist" ? 0 : rank.cells.length,
            tierCount: rank.type === "tierlist" ? rank.tiers.length : 0,
            background: rank.background,
          }
        : null;
    }),
  );
  const board = useStore(useShallow(selectActiveBoard));
  const rankCount = useStore((s) => Object.keys(s.ranks).length);
  const handleGridChange = useStore((s) => s.handleGridChange);
  const handleListLength = useStore((s) => s.handleListLength);
  const handleSetTiers = useStore((s) => s.handleSetTiers);
  const handleVisualToggle = useStore((s) => s.handleVisualToggle);
  const updateActiveRank = useStore((s) => s.updateActiveRank);

  const [isRenaming, setIsRenaming] = useState(false);
  const [isBackgroundPickerOpen, setIsBackgroundPickerOpen] = useState(false);
  const [draftTitle, setDraftTitle] = useState("");
  const titleInputRef = useRef<HTMLInputElement>(null);
  const asideRef = useRef<HTMLElement>(null);

  const rail = useRailResize({ isOpen, onClose });

  useEffect(() => {
    document.documentElement.toggleAttribute("data-sidebar-open", isOpen);
    return () => {
      document.documentElement.removeAttribute("data-sidebar-open");
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isRenaming) return;
    titleInputRef.current?.focus();
    titleInputRef.current?.select();
  }, [isRenaming]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || isRenaming) return;
      if (document.querySelector('[role="menu"], [role="listbox"]')) return;
      onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isOpen, isRenaming, onClose]);

  useFocusTrap(asideRef, isOpen && isMobileViewport());

  const requestDeleteThenClose = useCallback<RequestConfirm>(
    (title, message, action, toggle) => {
      requestConfirm(
        title,
        message,
        (checked) => {
          action(checked);
          if (isMobileViewport()) onClose();
        },
        toggle,
      );
    },
    [requestConfirm, onClose],
  );

  const requestProjectDelete = useProjectDeletion(requestDeleteThenClose);

  if (!project || !board) return null;

  const { grid, cellCount, tierCount, type: projectType } = project;

  const meta = projectTypeMeta(projectType);

  const handleClearAll = () => {
    requestConfirm(
      projectType === "tierlist" ? "Clear all tiers?" : "Clear this board?",
      "Every image returns to the Library. Re-add it to the board when you want to.",
      () => {
        useStore.getState().handleClearAll();
      },
    );
  };

  const handleDeleteProject = () => requestProjectDelete([project.id]);

  const settingsContext: SettingsContext = {
    projectType,
    board,
    rows: grid?.rows ?? 1,
    cols: grid?.cols ?? 1,
    cellCount,
    tierCount,
    patch: updateActiveRank,
    setGrid: handleGridChange,
    setListLength: handleListLength,
    setTierCount: (count) => {
      const rank = useStore.getState().ranks[useStore.getState().activeRankId];
      if (!rank || rank.type !== "tierlist") return;
      handleSetTiers(resizeTiers(rank.tiers, count));
    },
    toggle: handleVisualToggle,
  };

  const startRename = () => {
    setDraftTitle(project.title);
    setIsRenaming(true);
  };

  const commitRename = () => {
    const title = draftTitle.trim();
    if (title && title !== project.title) updateActiveRank({ title });
    setIsRenaming(false);
  };

  return (
    <>
      <BoardBackgroundModal
        isOpen={isBackgroundPickerOpen}
        onClose={() => setIsBackgroundPickerOpen(false)}
        onReopen={() => setIsBackgroundPickerOpen(true)}
      />

      <div
        aria-hidden={!isOpen || undefined}
        className={`fixed inset-0 bg-overlay z-rail-panel md:hidden transition-opacity duration-200 ${
          isOpen ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
        onClick={onClose}
      />

      <aside
        ref={asideRef}
        tabIndex={-1}
        inert={!isOpen || undefined}
        aria-label="Project settings"
        className={`
          shrink-0 overflow-hidden
          z-rail-panel
          fixed top-14 bottom-0 left-0
          md:relative md:top-auto md:bottom-auto md:left-auto
          rounded-r-panel md:rounded-none
          ${rail.animateWidth ? "transition-[width,opacity] duration-240 ease-emphasized" : "transition-none"}
          outline-none
          ${isOpen ? "rail-elevation" : ""}
          ${rail.isResizing ? "select-none" : ""}
        `}
        style={{
          width: isOpen ? `min(${rail.railWidth}px, 86vw)` : "0rem",
          opacity: isOpen ? 1 : 0,
          backgroundColor: "var(--color-rail)",
          borderRight: isOpen
            ? "0.5px solid var(--material-hairline)"
            : "0.5px solid transparent",
          pointerEvents: isOpen ? undefined : "none",
          transition: rail.isResizing
            ? "opacity 240ms var(--ease-emphasized)"
            : undefined,
        }}
      >
        <div className="w-full h-full flex flex-col">
          <ProjectHeader
            title={project.title}
            label={meta.longLabel}
            tint={meta.tint}
            TypeIcon={meta.icon}
            isRenaming={isRenaming}
            draftTitle={draftTitle}
            titleInputRef={titleInputRef}
            onDraftTitleChange={setDraftTitle}
            onStartRename={startRename}
            onCommitRename={commitRename}
            onCancelRename={() => setIsRenaming(false)}
            onClearAll={handleClearAll}
            onDeleteProject={handleDeleteProject}
            canDelete={rankCount > 1}
          />

          <motion.div
            className="flex-1 overflow-y-auto scrollbar-ios overflow-x-hidden overscroll-contain"
            initial={false}
            animate={isOpen ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
            transition={motionPreset.sheet}
          >
            <div className="flex flex-col gap-6 py-5 pb-6">
              <BoardSettings ctx={settingsContext} />

              <AppearanceSection
                projectType={projectType}
                board={board}
                background={project.background}
                onPickBackgroundImage={() => setIsBackgroundPickerOpen(true)}
                onUpdateRank={updateActiveRank}
              />
            </div>
          </motion.div>

          <div
            aria-hidden
            className="shrink-0"
            style={{ height: "env(safe-area-inset-bottom)" }}
          />
        </div>

        <RailResizeGrip
          railWidth={rail.railWidth}
          isResizing={rail.isResizing}
          snapClose={rail.snapClose}
          dragWidth={rail.dragWidth}
          onStart={rail.startResize}
          onCommit={rail.commitResize}
        />
      </aside>
    </>
  );
};
