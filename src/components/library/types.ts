export type LibraryTab = "stash" | "search" | "picker";

export interface LibraryDockProps {
  requestConfirm: (title: string, message: string, action: () => void) => void;
}
