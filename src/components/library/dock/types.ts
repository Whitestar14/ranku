import type { useLibraryController } from "../useLibraryController";

/** The full surface of the dock's controller, threaded down to each panel. */
export type DockController = ReturnType<typeof useLibraryController>;
