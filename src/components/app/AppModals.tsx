import React from "react";
import { ConfirmModal } from "@/components/ConfirmModal";
import { DuplicateModal } from "@/components/DuplicateModal";
import { ExportModal } from "@/components/ExportModal";
import { AboutModal } from "@/components/AboutModal";
import { SettingsModal } from "@app/SettingsModal";
import { ShortcutsModal } from "@/components/ShortcutModal";
import { ProjectsModal } from "@/components/ProjectsModal";
import { CropOverlay } from "@/components/CropOverlay";
import { ImageInfoModal } from "@/components/ImageInfoModal";
import { ImportChoiceModal } from "@/components/ImportChoiceModal";
import { useModalState } from "@/state/modalState";
import { useToast } from "@/context/ToastContext";
import { isUntouchedWorkspace } from "@/utils/storeUtils";
import { useStore } from "@/store/useStore";
import type { Rank } from "@/types";
import type { useAppController } from "@/hooks/useAppController";
import type { ImageFormat } from "@/utils/imageUtils";

import { useImageInfoState } from "@/state/imageInfoState";
import { useDuplicateModalState } from "@/state/duplicateModalState";

export const ExportModalHost: React.FC<{
  onExportImage: (
    format: ImageFormat,
    qualityScale: number,
    trimPadding: boolean,
  ) => void;
  onCopyImage: (qualityScale: number, trimPadding: boolean) => void;
}> = ({ onExportImage, onCopyImage }) => {
  const isOpen = useModalState((s) => s.isExportOpen);
  const close = useModalState((s) => s.closeExport);
  const trimPadding = useStore((s) => s.preferences.exportTrimmed ?? true);
  const format = useStore((s) => s.preferences.exportFormat ?? "png");
  const quality = useStore((s) => s.preferences.exportQuality ?? 2);
  const updatePreferences = useStore((s) => s.updatePreferences);
  return (
    <ExportModal
      isOpen={isOpen}
      onClose={close}
      onExportImage={onExportImage}
      onCopyImage={onCopyImage}
      trimPadding={trimPadding}
      onTrimPaddingChange={(trim) => updatePreferences({ exportTrimmed: trim })}
      format={format}
      quality={quality}
      onFormatChange={(value) => updatePreferences({ exportFormat: value })}
      onQualityChange={(value) => updatePreferences({ exportQuality: value })}
    />
  );
};

export const ConfirmModalHost: React.FC = () => {
  const confirm = useModalState((s) => s.confirm);
  const close = useModalState((s) => s.closeConfirm);
  return (
    <ConfirmModal
      isOpen={confirm.isOpen}
      title={confirm.title}
      message={confirm.message}
      toggle={confirm.toggle}
      onConfirm={confirm.onConfirm}
      onCancel={close}
    />
  );
};

export const AboutModalHost: React.FC = () => {
  const isOpen = useModalState((s) => s.isAboutOpen);
  const close = useModalState((s) => s.closeAbout);
  return <AboutModal isOpen={isOpen} onClose={close} />;
};

export const ImportChoiceModalHost: React.FC = () => {
  const pending = useModalState((s) => s.pendingImport);
  const setPending = useModalState((s) => s.setPendingImport);
  const isUntouched = useStore(isUntouchedWorkspace);
  const addToast = useToast();

  const apply = (mode: "merge" | "overwrite") => {
    const imported = pending
      ? useStore.getState().importState(pending, mode)
      : false;
    setPending(null);
    addToast(
      imported ? "success" : "error",
      imported
        ? "Data restored successfully!"
        : "No projects in that backup could be read.",
    );
  };

  return (
    <ImportChoiceModal
      isOpen={!!pending}
      isUntouchedWorkspace={isUntouched}
      onClose={() => setPending(null)}
      onSelect={apply}
    />
  );
};

export const DuplicateModalHost: React.FC = () => {
  const isOpen = useDuplicateModalState((s) => s.isOpen);
  const imageSrc = useDuplicateModalState((s) => s.imageSrc);
  const onConfirm = useDuplicateModalState((s) => s.confirm);
  const close = useDuplicateModalState((s) => s.close);
  return (
    <DuplicateModal
      isOpen={isOpen}
      imageSrc={imageSrc}
      onConfirm={onConfirm}
      onCancel={close}
    />
  );
};

export const ImageInfoHost: React.FC = () => {
  const isOpen = useImageInfoState((s) => s.isOpen);
  const item = useImageInfoState((s) => s.item);
  const collectionName = useImageInfoState((s) => s.collectionName);
  const isOnBoard = useImageInfoState((s) => s.isOnBoard);
  const close = useImageInfoState((s) => s.close);

  return (
    <ImageInfoModal
      isOpen={isOpen}
      item={item}
      collectionName={collectionName}
      isOnBoard={isOnBoard}
      onClose={close}
    />
  );
};

export const AppModals: React.FC<{
  app: ReturnType<typeof useAppController>;
  ranks: Rank[];
  onDeleteRanks: (ids: string[]) => void;
}> = ({ app, ranks, onDeleteRanks }) => (
  <>
    <ExportModalHost
      onExportImage={app.exportImage}
      onCopyImage={app.copyImage}
    />
    <ConfirmModalHost />
    <ImportChoiceModalHost />
    <SettingsModal />
    <AboutModalHost />

    <ShortcutsModal isOpen={app.isShortcutsOpen} onClose={app.closeShortcuts} />

    <ProjectsModal
      isOpen={app.isProjectsOpen}
      onClose={() => app.setIsProjectsOpen(false)}
      ranks={ranks}
      activeRankId={app.activeRankId}
      onSelectRank={app.setActiveRankId}
      onDeleteRank={(id) => onDeleteRanks([id])}
      onDeleteRanks={onDeleteRanks}
      onNewRank={app.handleNewRank}
      onUpdateRank={app.updateRankById}
      onOpenSettings={app.openSettings}
    />

    <DuplicateModalHost />
    <ImageInfoHost />
    <CropOverlay />
  </>
);
