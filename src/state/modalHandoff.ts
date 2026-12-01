/** Moves the window from a parent modal to a child, and back when it closes. */
export const handOffModal = (
  closeParent: () => void,
  openChild: (restoreParent: () => void) => void,
  reopenParent: () => void,
): void => {
  closeParent();
  openChild(reopenParent);
};
