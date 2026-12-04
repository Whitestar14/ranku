import React from "react";
import { motion, AnimatePresence } from "motion/react";
import { useShallow } from "zustand/react/shallow";
import { ChevronDown } from "lucide-react";
import { PixelIcon } from "@/components/pixel/PixelIcon";
import { StatusIsland } from "@/components/app/StatusIsland";
import { Button } from "@/components/ui/Button";
import { motion as motionPreset, layoutMotion } from "@/lib/motion";
import { useActivityState } from "@/state/activityState";

interface AppControlsProps {
  projectName: string;
  onOpenProjects: () => void;
  onToggleSidebar: () => void;
  onOpenExport: () => void;
  isSidebarOpen: boolean;
  onCreateProject: () => void;
  isScrolled?: boolean;
}

export const AppControls = React.memo(function AppControls({
  projectName,
  onOpenProjects,
  onToggleSidebar,
  onOpenExport,
  isSidebarOpen,
  onCreateProject,
  isScrolled = false,
}: AppControlsProps) {
  const {
    phase,
    label: activityLabel,
    seq,
  } = useActivityState(
    useShallow((s) => ({ phase: s.phase, label: s.label, seq: s.seq })),
  );

  const statusText = phase === "idle" ? null : (activityLabel ?? "Working");

  return (
    <header
      className={`z-chrome material-chrome ease-standard fixed top-0 right-0 left-0 h-14 transition-shadow duration-300 ${
        isScrolled ? "shadow-[0_1px_0_0_var(--material-hairline)]" : ""
      }`}
    >
      <div className="mx-auto grid h-full w-full max-w-480 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 px-2 md:px-4">
        <div className="flex min-w-0 items-center justify-start">
          <Button
            variant="ghost"
            size="md"
            iconOnly
            expandTap={false}
            onClick={onToggleSidebar}
            aria-label={
              isSidebarOpen ? "Close the sidebar" : "Open the sidebar"
            }
            title={isSidebarOpen ? "Close the sidebar" : "Open the sidebar"}
          >
            <PixelIcon name="sidebar" size={19} />
          </Button>
        </div>

        <div className="flex min-w-0 items-center gap-2">
          <motion.button
            onClick={onOpenProjects}
            whileTap={{ scale: 0.98 }}
            whileHover={{ scale: 1.015 }}
            layout
            transition={{ layout: layoutMotion, ...motionPreset.snappy }}
            aria-live="polite"
            className="material-thin hover:bg-hover flex h-9 min-w-0 items-center gap-1.5 rounded-full px-3 transition-colors duration-150"
            title={statusText ? statusText : "Switch project"}
          >
            <span className="relative block h-5 max-w-[40vw] min-w-[1ch] overflow-hidden text-left leading-5 sm:max-w-[320px]">
              <AnimatePresence mode="popLayout" initial={false}>
                {statusText ? (
                  <motion.span
                    key={`status-${seq}`}
                    initial={{ y: "120%", opacity: 0.4 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: "-120%", opacity: 0 }}
                    transition={motionPreset.control}
                    className="text-subheadline text-primary block font-medium whitespace-nowrap"
                  >
                    {statusText}
                  </motion.span>
                ) : (
                  <motion.span
                    key={`name-${projectName}`}
                    initial={{ y: "120%", opacity: 0.4 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: "-120%", opacity: 0 }}
                    transition={motionPreset.control}
                    className="text-subheadline text-text block truncate font-semibold tracking-tight whitespace-nowrap"
                  >
                    {projectName || "Untitled"}
                  </motion.span>
                )}
              </AnimatePresence>
            </span>
            <ChevronDown size={14} className="text-muted shrink-0" />
          </motion.button>

          <StatusIsland onCreateProject={onCreateProject} />
        </div>

        <div className="flex min-w-0 items-center justify-end gap-1">
          <Button
            variant="ghost"
            size="md"
            icon={<PixelIcon name="download" size={18} />}
            shape="pill"
            onClick={onOpenExport}
            aria-label="Export board as image"
            title="Export board as image"
            className="px-2.5 md:px-3.5"
          >
            <span className="hidden font-medium md:inline">Export</span>
          </Button>
        </div>
      </div>
    </header>
  );
});
