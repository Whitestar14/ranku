import React, { Suspense, useEffect, useState } from "react";
import { AnimatePresence, motion, useTransform } from "motion/react";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { Controls } from "@/components/Controls";
import { CropOverlay } from "@/components/CropOverlay";
import { ProjectSettingsSidebar } from "@/components/ProjectSettingsSidebar";
import { ProjectsModal } from "@/components/ProjectsModal";
import { ShortcutsSheet } from "@/components/ShortcutsSheet";
import { LoadingScreen } from "@/components/AppLogo";
import { BoardView, BoardWatermark } from "@/components/app/BoardView";
import { BoardTitle } from "@/components/app/BoardTitle";
import {
  AboutModalHost,
  ConfirmModalHost,
  DuplicateModalHost,
  ExportModalHost,
} from "@/components/app/ModalHosts";
import { SHEET_WIDTH } from "@/utils/boardStyle";
import { boardPalette } from "@/utils/boardPalette";
import { useStore } from "@/store/useStore";

import { useAppController } from "@/hooks/useAppController";
import { useProjectDeletion } from "@/hooks/useProjectDeletion";
import { useScrollDepth } from "@/hooks/useScrollDepth";

const Inbox = React.lazy(() =>
  import("@/components/Inbox").then((mod) => ({ default: mod.Inbox })),
);

export const App: React.FC = () => {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
};

const AppContent: React.FC = () => {
  const ctrl = useAppController();

  const { ref: mainRef, isScrolled, depth } = useScrollDepth<HTMLElement>();

  const [dockReady, setDockReady] = useState(false);
  useEffect(() => {
    const idle = (cb: () => void) =>
      typeof requestIdleCallback === "function"
        ? requestIdleCallback(cb, { timeout: 900 })
        : window.setTimeout(cb, 180);
    const cancel = (id: number) =>
      typeof cancelIdleCallback === "function"
        ? cancelIdleCallback(id)
        : window.clearTimeout(id);
    const handle = idle(() => setDockReady(true));
    return () => cancel(handle);
  }, []);

  const boardScale = useTransform(depth, [0, 1], [1, 0.982]);
  const boardY = useTransform(depth, [0, 1], [0, 10]);

  const activeRank = ctrl.activeRank;
  const theme = useStore((s) => s.theme);
  const requestProjectDelete = useProjectDeletion(ctrl.confirmAction);

  const rankList = React.useMemo(() => Object.values(ctrl.ranks), [ctrl.ranks]);

  const { setIsProjectsOpen, setIsSidebarOpen } = ctrl;
  const openProjects = React.useCallback(
    () => setIsProjectsOpen(true),
    [setIsProjectsOpen],
  );
  const closeProjects = React.useCallback(
    () => setIsProjectsOpen(false),
    [setIsProjectsOpen],
  );
  const closeSidebar = React.useCallback(
    () => setIsSidebarOpen(false),
    [setIsSidebarOpen],
  );

  const ready = ctrl.isLoaded && !!activeRank;

  const palette = activeRank
    ? boardPalette(activeRank.background, { isDark: theme?.isDark })
    : null;
  const mainPadding =
    activeRank?.type === "tierlist" ? "p-2 md:p-8" : "p-4 md:p-8";
  const containerPaddingClass =
    activeRank?.type === "tierlist" ? "p-4 md:p-8" : "p-4";

  return (
    <>
      <AnimatePresence mode="wait">
        {ctrl.showLoader && <LoadingScreen key="loader" />}
      </AnimatePresence>

      {!ready && <div className="app-viewport bg-background" />}

      {ready && activeRank && (
        <>
          {/* `app-viewport` is 100vh (& 100dvh fallback) so the boards clamp to the available width */}
          <div className="app-viewport flex flex-col overflow-hidden">
            <Controls
              projectName={activeRank.title}
              isScrolled={isScrolled}
              onOpenProjects={openProjects}
              onToggleSidebar={ctrl.toggleSidebar}
              onOpenExport={ctrl.openExport}
              isSidebarOpen={ctrl.isSidebarOpen}
              onCreateProject={ctrl.createProjectLikeCurrent}
            />

            <ExportModalHost
              onExportImage={ctrl.exportImage}
              onCopyImage={ctrl.copyImage}
            />
            <ConfirmModalHost />
            <AboutModalHost />

            <ShortcutsSheet
              isOpen={ctrl.isShortcutsOpen}
              onClose={ctrl.closeShortcuts}
            />

            <ProjectsModal
              isOpen={ctrl.isProjectsOpen}
              onClose={closeProjects}
              ranks={rankList}
              activeRankId={ctrl.activeRankId}
              onSelectRank={ctrl.setActiveRankId}
              onDeleteRank={(id) => requestProjectDelete([id])}
              onDeleteRanks={(ids) => requestProjectDelete(ids)}
              onNewRank={ctrl.handleNewRank}
              onUpdateRank={ctrl.updateRankById}
            />

            <DuplicateModalHost />
            <CropOverlay />

            <div className="flex flex-1 overflow-hidden pt-14">
              <ProjectSettingsSidebar
                isOpen={ctrl.isSidebarOpen}
                onClose={closeSidebar}
                requestConfirm={ctrl.confirmAction}
              />

              <div className="flex-1 flex flex-col min-w-0 relative bg-background">
                <main
                  ref={mainRef}
                  style={{
                    paddingBottom: "calc(var(--dock-clearance, 4rem) + 2.5rem)",
                  }}
                  className={`flex-1 overflow-y-auto scrollbar-ios flex flex-col items-center ${mainPadding}`}
                  onClick={() =>
                    ctrl.interactionState && ctrl.setInteractionState(null)
                  }
                >
                  {/* The scroll-linked transform lives on a wrapper outside
                  `gridRef` because `html-to-image` would otherwise bake `scale(0.98)` into every
                  exported PNG. */}
                  <motion.div
                    style={{
                      scale: boardScale,
                      y: boardY,
                      willChange: isScrolled ? "transform" : undefined,
                    }}
                    className={SHEET_WIDTH[activeRank.type]}
                  >
                    <div
                      ref={ctrl.gridRef}
                      className={`relative ${SHEET_WIDTH[activeRank.type]} transition-[background-color,padding] duration-200 ease-standard ${containerPaddingClass}`}
                      style={
                        {
                          backgroundColor: palette?.sheet ?? "",
                          ...palette?.ink,
                          isolation: "isolate",
                        } as React.CSSProperties
                      }
                      onClick={(e) => {
                        e.stopPropagation();
                        if (ctrl.interactionState)
                          ctrl.setInteractionState(null);
                      }}
                    >
                      {palette?.image && (
                        <img
                          src={palette.image.src}
                          alt=""
                          aria-hidden
                          draggable={false}
                          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                          style={{
                            zIndex: -1,
                            objectPosition: `${palette.image.x}% ${palette.image.y}%`,
                            transform: `scale(${palette.image.zoom})`,
                          }}
                        />
                      )}
                      <BoardTitle activeRank={activeRank} ctrl={ctrl} />
                      <BoardView activeRank={activeRank} />
                      <BoardWatermark activeRank={activeRank} />
                    </div>
                  </motion.div>
                </main>

                {dockReady && (
                  <Suspense fallback={null}>
                    <Inbox
                      requestConfirm={ctrl.confirmAction}
                      onOpenAbout={ctrl.openAbout}
                    />
                  </Suspense>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </>
  );
};
