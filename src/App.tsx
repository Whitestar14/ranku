import React, { Suspense, useEffect, useState } from "react";
import { AnimatePresence, motion, useTransform } from "motion/react";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { AppControls } from "@app/AppControls";
import { ProjectSettingsSidebar } from "@app/ProjectSettingsSidebar";
import { LoadingScreen } from "@/components/AppLogo";
import { BoardView, BoardWatermark } from "@app/BoardView";
import { BoardTitle } from "@app/BoardTitle";
import { AppModals } from "@app/AppModals";
import { SHEET_WIDTH } from "@/utils/boardStyle";
import { boardPalette } from "@/theme/palette";
import { useStore } from "@/store/useStore";

import { useAppController } from "@/hooks/useAppController";
import { useProjectDeletion } from "@/hooks/useProjectDeletion";
import { useScrollDepth } from "@/hooks/useScrollDepth";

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

              <div className="flex-1 flex flex-col min-w-0 relative bg-background">
                <main
                  ref={mainRef}
                  style={{
                    paddingBottom: "calc(var(--dock-clearance, 4rem) + 2.5rem)",
                  }}
                  className={`flex-1 overflow-y-auto scrollbar-ios flex flex-col items-center ${mainPadding}`}
                  onClick={() =>
                    app.interactionState && app.setInteractionState(null)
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
                        if (app.interactionState)
                          app.setInteractionState(null);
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
                  </motion.div>
                </main>

                {dockReady && (
                  <Suspense fallback={null}>
                    <LibraryDock
                      requestConfirm={app.confirmAction}
                      onOpenAbout={app.openAbout}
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
