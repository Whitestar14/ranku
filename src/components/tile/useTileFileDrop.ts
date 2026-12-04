import { useCallback, useState } from "react";
import { readFileAsDataURL } from "@/utils/imageFile";
import { useToast } from "@/context/ToastContext";

interface UseTileFileDropOptions {
  setImage: (src: string) => void;
  importFromUrl?: (url: string) => void;
  clearInteraction: () => void;
}

/** Manages external desktop file drops and URL import modal state for a tile. */
export function useTileFileDrop({
  setImage,
  importFromUrl,
  clearInteraction,
}: UseTileFileDropOptions) {
  const addToast = useToast();
  const [isUrlModalOpen, setIsUrlModalOpen] = useState(false);
  const [isFileDragOver, setIsFileDragOver] = useState(false);

  const handleFileDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsFileDragOver(false);
      const file = e.dataTransfer.files?.[0];
      if (!file) return;
      void readFileAsDataURL(file)
        .then(setImage)
        .catch(() => addToast("error", "Could not read that image"));
    },
    [setImage, addToast],
  );

  const handleFileDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsFileDragOver(true);
  }, []);

  const handleFileDragLeave = useCallback(() => setIsFileDragOver(false), []);

  const openUrlModal = useCallback(() => setIsUrlModalOpen(true), []);
  const closeUrlModal = useCallback(() => setIsUrlModalOpen(false), []);

  const submitUrl = useCallback(
    (url: string) => {
      (importFromUrl ?? setImage)(url);
      clearInteraction();
    },
    [importFromUrl, setImage, clearInteraction],
  );

  return {
    isFileDragOver,
    isUrlModalOpen,
    openUrlModal,
    closeUrlModal,
    submitUrl,
    handleFileDrop,
    handleFileDragOver,
    handleFileDragLeave,
  };
}
