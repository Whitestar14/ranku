import React, { useRef } from "react";
import { useStore } from "@/store/useStore";
import { useShallow } from "zustand/react/shallow";
import { useModalState } from "@/state/modalState";
import { useShortcutState } from "@/state/shortcutState";
import { handOffModal } from "@/state/modalHandoff";

import { Modal } from "@/components/ui/Modal";
import { Toggle } from "@/components/ui/Toggle";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { SwatchGroup, type SwatchOption } from "@/components/ui/SwatchGroup";
import {
  ChevronRight,
  Download,
  Info,
  Keyboard,
  Layers,
  Minimize2,
  Moon,
  Sparkles,
  Sun,
  Trash2,
  Upload,
} from "lucide-react";
import {
  ACCENT_BLUE_DARK,
  SCHEMA_VERSION,
  exportStateToRanku,
} from "@/utils/storage";
import { decodeRanku } from "@/utils/rankuFile";
import { isUntouchedWorkspace } from "@/utils/storeUtils";
import { SettingRow } from "@/components/ui/SettingCard";
import { SettingsSection } from "@/components/ui/SettingsSection";
import { KeyCaps } from "@/components/ui/KeyCap";
import { ImportChoiceModal } from "@/components/ImportChoiceModal";
import { useToast } from "@/context/ToastContext";
import { runActivity } from "@/state/activityState";
import { useCanHover } from "@/hooks/useCanHover";
import {
  resolveGlassEnabled,
  useSystemReduceTransparency,
} from "@/hooks/useGlassEffects";
import type { GlobalState } from "@/types";

const ACCENT_PRESETS = [
  { name: "Blue", value: ACCENT_BLUE_DARK },
  { name: "Purple", value: "#8b5cf6" },
  { name: "Pink", value: "#ec4899" },
  { name: "Orange", value: "#f59e0b" },
  { name: "Green", value: "#10b981" },
  { name: "Teal", value: "#06b6d4" },
  { name: "Red", value: "#f43f5e" },
] as const;

const ACCENT_OPTIONS: readonly SwatchOption[] = ACCENT_PRESETS.map(
  (preset) => ({ value: preset.value, label: preset.name }),
);

/** App settings sheet. About opens from here and hands the window back. */
export const SettingsModal: React.FC = () => {
  const isOpen = useModalState((s) => s.isSettingsOpen);
  const close = useModalState((s) => s.closeSettings);
  const open = useModalState((s) => s.openSettings);
  const openAbout = useModalState((s) => s.openAbout);
  const openShortcuts = useShortcutState((s) => s.open);
  const requestConfirm = useModalState((s) => s.requestConfirm);

  return (
    <Modal
      isOpen={isOpen}
      onClose={close}
      title="Settings"
      className="max-w-110 h-[min(76dvh,620px)]"
      contentClassName="p-0 flex-1 min-h-0 flex flex-col"
      onDone={close}
    >
      <SettingsDockPanel
        requestConfirm={requestConfirm}
        onOpenAbout={() => handOffModal(close, openAbout, open)}
        onOpenShortcuts={() => handOffModal(close, openShortcuts, open)}
      />
    </Modal>
  );
};

export const SettingsDockPanel: React.FC<{
  requestConfirm?: (
    title: string,
    message: string,
    onConfirm: () => void,
  ) => void;
  onOpenAbout?: () => void;
  onOpenShortcuts?: () => void;
}> = ({ requestConfirm, onOpenAbout, onOpenShortcuts }) => {
  const {
    accent,
    glassEffects,
    disableGrain,
    autoCloseDesktop,
    isDark,
    updateTheme,
    updatePreferences,
  } = useStore(
    useShallow((s) => ({
      accent: s.theme?.accentColor ?? ACCENT_BLUE_DARK,
      isDark: s.theme?.isDark ?? true,
      glassEffects: s.preferences.glassEffects ?? "auto",
      disableGrain: s.preferences.disableGrain ?? false,
      autoCloseDesktop: s.preferences.autoCloseDockOnDragDesktop ?? false,
      updateTheme: s.updateGlobalTheme,
      updatePreferences: s.updatePreferences,
    })),
  );

  const canHover = useCanHover();
  const systemReduce = useSystemReduceTransparency();
  const glassEnabled = resolveGlassEnabled(glassEffects, systemReduce);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isChoiceModalOpen, setIsChoiceModalOpen] = React.useState(false);
  const [pendingState, setPendingState] = React.useState<GlobalState | null>(
    null,
  );
  const addToast = useToast();
  const isUntouched = useStore(isUntouchedWorkspace);

  /* ---------- Data actions ---------- */

  const handleExportBackup = () =>
    runActivity(
      "Backing up",
      async () => exportStateToRanku(useStore.getState()),
      { successLabel: "Backup saved" },
    );

  const handleImportBackup = async (file: File) => {
    let json: unknown;
    try {
      json = await decodeRanku(await file.arrayBuffer());
    } catch {
      addToast("error", "This file is not a readable Ranku backup.");
      return;
    }

    if (
      json &&
      typeof json === "object" &&
      typeof (json as GlobalState).version === "number" &&
      (json as GlobalState).ranks
    ) {
      /* A backup from another schema is not converted: its boards would have
         to be guessed at, so it is refused with the reason instead. */
      if ((json as GlobalState).version !== SCHEMA_VERSION) {
        addToast(
          "error",
          "This backup was made by a different version of Ranku.",
        );
        return;
      }
      setPendingState(json as GlobalState);
      setIsChoiceModalOpen(true);
    } else {
      addToast("error", "Invalid backup. Choose a Ranku backup file.");
    }
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar overscroll-contain p-4 flex flex-col gap-6">
      <SettingsSection title="Appearance">
        <SettingRow
          as="div"
          icon={isDark ? <Moon size={16} /> : <Sun size={16} />}
          iconBg="bg-amber-500/20 text-amber-500"
          label="Theme"
          right={
            <div className="w-34">
              <SegmentedControl
                value={isDark ? "dark" : "light"}
                onChange={(v) => updateTheme({ isDark: v === "dark" })}
                options={[
                  { value: "light", label: "Light" },
                  { value: "dark", label: "Dark" },
                ]}
              />
            </div>
          }
        />

        <div className="flex flex-col gap-3 px-4 py-3.5">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-footnote font-semibold text-text">
              Accent Colour
            </span>
            <span className="text-caption-1 text-muted">
              Buttons, links, selection
            </span>
          </div>

          <SwatchGroup
            ariaLabel="Accent colour"
            options={ACCENT_OPTIONS}
            value={accent}
            onChange={(v) => updateTheme({ accentColor: v })}
            custom={{
              label: "Custom accent colour",
              value: accent,
              onChange: (v) => updateTheme({ accentColor: v }),
            }}
          />
        </div>

        <SettingRow
          as="div"
          icon={<Layers size={16} />}
          iconBg="bg-indigo-500/20 text-indigo-400"
          label="Blur & transparency"
          sublabel="Frosted surfaces behind panels, menus, and overlays."
          right={
            <Toggle
              aria-label="Blur and transparency"
              checked={glassEnabled}
              onCheckedChange={(v) =>
                updatePreferences({ glassEffects: v ? "on" : "off" })
              }
            />
          }
        />
        <SettingRow
          as="div"
          icon={<Sparkles size={16} />}
          iconBg="bg-emerald-500/20 text-emerald-400"
          label="Surface grain effect"
          sublabel="Add fine grainy texture over cards. Disable to improve scrolling."
          right={
            <Toggle
              aria-label="Surface grain"
              checked={!disableGrain}
              onCheckedChange={(v) => updatePreferences({ disableGrain: !v })}
            />
          }
        />
        <SettingRow
          as="div"
          icon={<Minimize2 size={16} />}
          iconBg="bg-purple-500/20 text-purple-400"
          label="Auto-close library"
          sublabel="Hides the dock while dragging images out."
          right={
            <Toggle
              aria-label="Auto-close dock while dragging"
              checked={autoCloseDesktop}
              onCheckedChange={(v) =>
                updatePreferences({ autoCloseDockOnDragDesktop: v })
              }
            />
          }
        />
      </SettingsSection>

      <SettingsSection title="Data">
        <SettingRow
          as="button"
          icon={<Download size={16} />}
          label="Backup Data"
          sublabel="Exports one compressed .ranku file."
          onClick={handleExportBackup}
        />
        <SettingRow
          as="button"
          icon={<Upload size={16} />}
          label="Restore Data"
          sublabel="Reads .ranku files and older .json backups."
          onClick={() => fileInputRef.current?.click()}
        />
        <SettingRow
          as="button"
          icon={<Trash2 size={16} />}
          iconBg="bg-destructive/15 text-destructive"
          label="Erase App Data"
          destructive
          onClick={() => {
            requestConfirm?.(
              "Erase App Data?",
              "This will delete everything including all ranks, collections, and preferences. It cannot be undone.",
              () => {
                localStorage.removeItem("ranku-state");
                indexedDB.deleteDatabase("ranku-db");
                indexedDB.deleteDatabase("keyval-store");
                window.location.reload();
              },
            );
          }}
        />
      </SettingsSection>

      <SettingsSection title="App">
        {canHover && (
          <SettingRow
            as="button"
            onClick={onOpenShortcuts}
            icon={<Keyboard size={16} />}
            iconBg="bg-rose-500/10 text-rose-400"
            label="Keyboard shortcuts"
            right={<KeyCaps keys={["⌘", "/"]} />}
          />
        )}
        <SettingRow
          as="button"
          onClick={onOpenAbout}
          icon={<Info size={16} />}
          iconBg="bg-primary/10 text-primary"
          label="About Ranku"
          right={<ChevronRight size={16} className="text-muted/50" />}
        />
      </SettingsSection>

      <input
        type="file"
        ref={fileInputRef}
        className="hidden"
        accept=".ranku,.json,application/json,application/x-ranku"
        onChange={(e) => {
          if (e.target.files && e.target.files[0]) {
            void handleImportBackup(e.target.files[0]);
            e.target.value = "";
          }
        }}
      />

      <ImportChoiceModal
        isOpen={isChoiceModalOpen}
        isUntouchedWorkspace={isUntouched}
        onClose={() => setIsChoiceModalOpen(false)}
        onSelect={(mode) => {
          if (pendingState) {
            const imported = useStore
              .getState()
              .importState(pendingState, mode);
            setIsChoiceModalOpen(false);
            setPendingState(null);
            addToast(
              imported ? "success" : "error",
              imported
                ? "Data restored successfully!"
                : "No projects in that backup could be read.",
            );
          }
        }}
      />
    </div>
  );
};
