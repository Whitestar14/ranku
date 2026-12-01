export type LibraryTab = "stash" | "search" | "picker";
export type DockSurface = "library" | "settings";

export interface LibraryDockProps {
  requestConfirm: (title: string, message: string, action: () => void) => void;
  onOpenAbout?: () => void;
}
