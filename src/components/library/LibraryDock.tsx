import { useLibraryController } from "./useLibraryController";
import { BottomDockLayout } from "./BottomDockLayout";
import type { LibraryDockProps } from "./types";

export type { LibraryDockProps };

export function LibraryDock({ requestConfirm, onOpenAbout }: LibraryDockProps) {
  return (
    <BottomDockLayout 
      dock={useLibraryController(requestConfirm)} 
      requestConfirm={requestConfirm} 
      onOpenAbout={onOpenAbout}
    />
  );
}
