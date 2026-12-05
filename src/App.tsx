import React, { Suspense, useEffect, useState } from "react";
import { AnimatePresence } from "motion/react";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { AppControls } from "@app/AppControls";
import { ProjectSettingsSidebar } from "@app/ProjectSettingsSidebar";
import { LoadingScreen } from "@/components/LoadingScreen";
import { BoardView, BoardWatermark } from "@app/BoardView";
import { BoardTitle } from "@app/BoardTitle";
import { AppModals } from "@app/AppModals";
import { HolidayTrim } from "@app/HolidayTrim";
import { SHEET_WIDTH } from "@/core/board";
import { boardPalette } from "@/utils/palette";
import { useStore } from "@/store/useStore";

import { useAppController } from "@/hooks/useAppController";
import { useProjectDeletion } from "@/hooks/useProjectDeletion";
import { useScrolledPast } from "@/hooks/useScrolledPast";
import { BoardAddButton } from "./components/app/BoardAddButton";

const LibraryDock = React.lazy(() =>
  import("@library/LibraryDock").then((mod) => ({ default: mod.LibraryDock })),
);

export const App: React.FC = () => {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
};

const AppContent: React.FC = () => {
  const app = useAppController();

  const { ref: mainRef, isScrolled } = useScrolledPast<HTMLElement>();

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

  const activeRank = app.activeRank;
  const theme = useStore((s) => s.theme);
  const requestProjectDelete = useProjectDeletion(app.confirmAction);

  const rankList = React.useMemo(() => Object.values(app.ranks), [app.ranks]);

  const { setIsProjectsOpen, setIsSidebarOpen } = app;
  const openProjects = React.useCallback(
    () => setIsProjectsOpen(true),
    [setIsProjectsOpen],
  );
  const closeSidebar = React.useCallback(
    () => setIsSidebarOpen(false),
    [setIsSidebarOpen],
  );

  const ready = app.isLoaded && !!activeRank;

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
        {app.showLoader && <LoadingScreen key="loader" />}
      </AnimatePresence>

      {!ready && <div className="app-viewport bg-background" />}

      {ready && activeRank && (
        <>
          {/* `app-viewport` is 100vh (& 100dvh fallback) so the boards clamp to the available width */}
          <div className="app-viewport flex flex-col overflow-hidden">
            <HolidayTrim isDark={theme?.isDark} />

            <AppControls
              projectName={activeRank.title}
              isScrolled={isScrolled}
              onOpenProjects={openProjects}
              onToggleSidebar={app.toggleSidebar}
              onOpenExport={app.openExport}
              isSidebarOpen={app.isSidebarOpen}
              onCreateProject={app.createProjectLikeCurrent}
            />

            <AppModals
              app={app}
              ranks={rankList}
              onDeleteRanks={requestProjectDelete}
            />

            <div className="flex flex-1 overflow-hidden pt-14">
              <ProjectSettingsSidebar
                isOpen={app.isSidebarOpen}
                onClose={closeSidebar}
                requestConfirm={app.confirmAction}
              />

              <div className="relative flex min-w-0 flex-1 flex-col bg-background">
                <main
                  ref={mainRef}
                  data-app-scroller=""
                  style={{
                    paddingBottom: "calc(var(--dock-clearance, 4rem) + 2.5rem)",
                  }}
                  className={`scrollbar-ios flex flex-1 flex-col items-center overflow-y-auto ${mainPadding}`}
                  onClick={() =>
                    app.interactionState && app.setInteractionState(null)
                  }
                >
                  {/* TODO: the scroll-linked depth on the scroller timeline (css class `.board-scroll`) kept messing up
                   with dnd-kit's cached delta calculations on large boards. removed now, will reintroduce when fixed later */}
                  <div className={`${SHEET_WIDTH[activeRank.type]}`}>
                    <div
                      ref={app.gridRef}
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
                        if (app.interactionState) app.setInteractionState(null);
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
                      <BoardTitle activeRank={activeRank} app={app} />
                      <BoardView activeRank={activeRank} />
                      <BoardWatermark activeRank={activeRank} />
                    </div>
                  </div>
                  <BoardAddButton activeRank={activeRank} />
                </main>

                {dockReady && (
                  <Suspense fallback={null}>
                    <LibraryDock requestConfirm={app.confirmAction} />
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
