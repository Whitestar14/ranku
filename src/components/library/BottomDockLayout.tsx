import React from "react";
import { useStore } from "@/store/useStore";
import { DockCollapsedBar } from "./dock/DockCollapsedBar";
import { DockExpandedContent } from "./dock/DockExpandedContent";
import { useDockDropZone } from "./dock/useDockDropZone";
import { useExternalDragZone } from "./dock/useExternalDragZone";
import type { DockController } from "./dock/types";

export type { DockController as BottomDockCtrl } from "./dock/types";

import {
  DOCK_COLLAPSED_HEIGHT_REM,
  DOCK_OPEN_HEIGHT as OPEN_HEIGHT,
} from "@/constants/layout";

const DOCK_RADIUS = "var(--radius-bar)";

export const BottomDockLayout: React.FC<{
  dock: DockController;
  requestConfirm?: (
    title: string,
    message: string,
    onConfirm: () => void,
  ) => void;
  onOpenAbout?: () => void;
}> = ({ dock, requestConfirm, onOpenAbout }) => {
  const autoCloseDockDesktop = useStore(
    (s) => s.preferences.autoCloseDockOnDragDesktop ?? false,
  );

  const { setDockSurface, setActiveTab, setIsExpanded } = dock;
  const [autoFocusSearch, setAutoFocusSearch] = React.useState(false);
  const isExternalDrag = useExternalDragZone();

  const { isDockHot, isDndOver, setDockRefs } = useDockDropZone({
    isExpanded: dock.isExpanded,
    setIsExpanded: dock.setIsExpanded,
    isDraggingFromDock: dock.isDraggingFromDock,
    autoCloseOnDragDesktop: autoCloseDockDesktop,
  });

  const focusResetTimer = React.useRef<number | undefined>(undefined);

  React.useEffect(() => {
    const handleOpenSearch = () => {
      setDockSurface("library");
      setActiveTab("search");
      setIsExpanded(true);
      setAutoFocusSearch(true);
      // Brief timeout to let focus happen, then reset so it can be re-triggered.
      window.clearTimeout(focusResetTimer.current);
      focusResetTimer.current = window.setTimeout(
        () => setAutoFocusSearch(false),
        500,
      );
    };
    window.addEventListener("open-inbox-search", handleOpenSearch);
    return () => {
      window.removeEventListener("open-inbox-search", handleOpenSearch);
      window.clearTimeout(focusResetTimer.current);
    };
  }, [setDockSurface, setActiveTab, setIsExpanded]);

  const open = dock.isExpanded;

  React.useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty(
      "--dock-clearance",
      open
        ? `calc(${OPEN_HEIGHT} + 1rem + env(safe-area-inset-bottom, 0px))`
        : `calc(${DOCK_COLLAPSED_HEIGHT_REM}rem + 1rem + env(safe-area-inset-bottom, 0px))`,
    );
    return () => {
      root.style.removeProperty("--dock-clearance");
    };
  }, [open]);

  const isDropActive = dock.isDragOver || isDndOver;

  const isDraggingItem = !open && dock.isDraggingFromDock;

  return (
    <div
      className="fixed z-rail md:px-4 flex justify-center"
      // shift by a distance of the sidebar's railwidth on desktop
      style={{
        left: "var(--dock-inset-left, 0px)",
        right: 0,
        bottom: "calc(1rem + env(safe-area-inset-bottom, 0px))",
      }}
    >
      {isExternalDrag && (
        <div
          aria-hidden
          className="absolute inset-x-0 bottom-0 h-32 z-0"
          onDragEnter={dock.handleDragEnter}
          onDragOver={dock.handleDragOver}
          onDragLeave={dock.handleDragLeave}
          onDrop={dock.handleDrop}
        />
      )}

      <div
        ref={setDockRefs}
        className={`
          relative overflow-hidden flex flex-col squircle overscroll-contain
          ${open ? "material-thick" : "material-thin material-lit"}
          ${isDropActive ? "dock-drop-active" : isDockHot ? "dock-drop-hot" : ""}
        `}
        style={{
          width: open ? "100%" : "clamp(220px, calc(100vw - 120px), 310px)",
          maxWidth: "768px",
          height: open ? OPEN_HEIGHT : `${DOCK_COLLAPSED_HEIGHT_REM}rem`,
          borderRadius: DOCK_RADIUS,
          transition: open
            ? "width 210ms var(--ease-emphasized), height 260ms var(--ease-emphasized) 120ms"
            : "width 240ms var(--ease-emphasized) 90ms, height 190ms var(--ease-emphasized)",
        }}
        onDragEnter={dock.handleDragEnter}
        onDragOver={dock.handleDragOver}
        onDragLeave={dock.handleDragLeave}
        onDrop={dock.handleDrop}
      >
        <DockCollapsedBar
          inert={open}
          isDraggingItem={isDraggingItem}
          onExpand={() => dock.setIsExpanded(true)}
          onOpenLibrary={() => {
            dock.setDockSurface("library");
            if (dock.activeTab === "picker") dock.setActiveTab("search");
            dock.setIsExpanded(true);
          }}
          onOpenSettings={() => {
            dock.setDockSurface("settings");
            dock.setIsExpanded(true);
          }}
        />

        {(open || dock.isDraggingFromDock) && (
          <div className={open ? "contents" : "hidden"}>
            <DockExpandedContent
              dock={dock}
              autoFocusSearch={autoFocusSearch}
              requestConfirm={requestConfirm}
              onOpenAbout={onOpenAbout}
            />
          </div>
        )}
      </div>
    </div>
  );
};
