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
    onConfirm: () => void
  ) => void;
  onOpenAbout?: () => void;
}> = ({ dock, requestConfirm, onOpenAbout }) => {
  const autoCloseDockDesktop = useStore(
    (s) => s.preferences.autoCloseDockOnDragDesktop ?? false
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

  /* The board scrolls behind the dock, so it reserves exactly the space the
     dock occupies: a bar when collapsed, the full panel when open. Publishing
     it as a variable keeps App from having to know the dock's height. */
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
  /* The panel stays mounted after it collapses so a drag keeps its source
     node, but none of it may show through the collapsed bar. */
  const isDraggingItem = !open && dock.isDraggingFromDock;

  return (
    <div
      className="fixed z-rail md:px-4 flex justify-center"
      /* `--dock-inset-left` is the rail's width while it is open on desktop, so
         the dock centres in the content column instead of under the rail. The
         bottom gap includes the home indicator on a phone, which is where a
         floating bar is most likely to be swallowed. */
      style={{
        left: "var(--dock-inset-left, 0px)",
        right: 0,
        bottom: "calc(1rem + env(safe-area-inset-bottom, 0px))",
      }}
    >
      {isExternalDrag && (
        /* A tall, full-width spring zone that only exists mid-drag. It widens
           the target from the collapsed bar's 48px to the whole bottom of the
           window, so a drag "in" opens the dock instead of silently missing. */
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
          dock-surface relative overflow-hidden flex flex-col squircle overscroll-contain
          ${open ? "material-thick" : "material-thin material-lit"}
          ${isDropActive ? "dock-drop-active" : isDockHot ? "dock-drop-hot" : ""}
        `}
        style={{
          width: open ? "100%" : "clamp(220px, calc(100vw - 120px), 310px)",
          maxWidth: "768px",
          height: open ? OPEN_HEIGHT : `${DOCK_COLLAPSED_HEIGHT_REM}rem`,
          // Keep the radius constant so the shape does not morph while resizing.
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

        {/* Mounted only while open, and while an item is dragged out of it.
            Keeping the hidden library mounted held every decoded poster in
            memory long after the dock had been closed. */}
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
