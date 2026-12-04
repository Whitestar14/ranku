import { useCallback, useEffect, useRef, type RefObject } from "react";
import { useStore } from "@/store/useStore";
import { useToast } from "@/context/ToastContext";
import { readFileAsDataURL } from "@/utils/imageFile";
import { runActivity, useActivityState } from "@/state/activityState";
import { useBoardInteractionState } from "@/state/interactionState";

/** Handles file uploads, progress reporting, and clipboard image paste into the library/board. */
export function useLibraryIngest() {
  const addToast = useToast();
  const handleInboxUpload = useStore((s) => s.handleInboxUpload);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const ingestFiles = useCallback(
    (files: FileList) => {
      const list = Array.from(files);
      if (list.length === 0) return;

      if (list.length === 1 && list[0].size < 512_000) {
        void (async () => {
          try {
            const added = handleInboxUpload(await readFileAsDataURL(list[0]));
            if (!added) addToast("info", "Already in the collection");
          } catch {
            addToast("error", "Could not read that image");
          }
        })();
        return;
      }

      void runActivity(
        list.length === 1
          ? "Processing image"
          : `Importing ${list.length} images`,
        async () => {
          let failed = 0;
          let skipped = 0;
          for (let i = 0; i < list.length; i++) {
            try {
              if (!handleInboxUpload(await readFileAsDataURL(list[i]))) {
                skipped++;
              }
            } catch {
              failed++;
            }
            useActivityState.getState().setProgress((i + 1) / list.length);
          }
          if (failed === list.length) {
            addToast("error", "Could not read those images");
            throw new Error("No images could be read");
          }
          if (failed > 0) {
            addToast(
              "info",
              failed === 1
                ? "One image could not be read"
                : `${failed} images could not be read`,
            );
          }
          if (skipped > 0) {
            addToast(
              "info",
              skipped === 1
                ? "One image was already in the collection"
                : `${skipped} images were already in the collection`,
            );
          }
        },
        {
          successLabel: "Import complete",
          errorLabel: "Import failed",
        },
      );
    },
    [handleInboxUpload, addToast],
  );

  /* Images copied in another window (or another app) land here. A selected
     board position is the most specific target; otherwise the stash is. */
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target instanceof Element ? e.target : null;
      if (
        target?.closest("input, textarea, select, [contenteditable='true']")
      ) {
        return;
      }
      const files = Array.from(e.clipboardData?.files ?? []).filter((f) =>
        f.type.startsWith("image/"),
      );
      if (files.length === 0) return;
      e.preventDefault();

      void (async () => {
        const images: string[] = [];
        let failed = 0;
        for (const file of files) {
          try {
            images.push(await readFileAsDataURL(file));
          } catch {
            failed++;
          }
        }
        if (images.length === 0) {
          addToast("error", "Could not paste that image");
          return;
        }
        if (failed > 0) {
          addToast(
            "info",
            failed === 1
              ? "One pasted image could not be read"
              : `${failed} pasted images could not be read`,
          );
        }

        const ui = useBoardInteractionState.getState();
        const selected = ui.interactionState;
        if (selected?.type === "cell" && images.length === 1) {
          useStore
            .getState()
            .handleUpdateCell(selected.index, { imageSrc: images[0] });
          ui.setInteractionState(null);
          addToast("success", `Pasted into position ${selected.index + 1}`);
          return;
        }

        const added = images.filter((src) => handleInboxUpload(src)).length;
        if (added === 0) {
          addToast("info", "Already in the collection");
        } else {
          addToast(
            "success",
            added === 1
              ? "Image added to stash"
              : `${added} images added to stash`,
          );
        }
      })();
    };

    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [handleInboxUpload, addToast]);

  const onFileInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files?.length) ingestFiles(e.target.files);
      // Let the same file be chosen twice in a row.
      e.target.value = "";
    },
    [ingestFiles],
  );

  return {
    fileInputRef: fileInputRef as RefObject<HTMLInputElement | null>,
    ingestFiles,
    onFileInputChange,
  };
}
