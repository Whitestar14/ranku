import React from "react";
import { Modal } from "@/components/ui/Modal";
import { KeyCaps } from "@/components/ui/KeyCap";
import { SettingsSection } from "@/components/ui/SettingsSection";

interface Shortcut {
  keys: string[];
  label: string;
}

const GROUPS: { title: string; items: Shortcut[] }[] = [
  {
    title: "Anywhere",
    items: [
      { keys: ["⌘", "/"], label: "This sheet" },
      { keys: ["⌘", "B"], label: "Toggle settings rail" },
      { keys: ["⌘", "D"], label: "Open or close the dock" },
      { keys: ["⌘", "M"], label: "Toggle dark/light theme" },
      { keys: ["⌘", "Z"], label: "Undo" },
      { keys: ["⇧", "⌘", "Z"], label: "Redo" },
      { keys: ["⌘", "V"], label: "Paste an image" },
      { keys: ["⌘", "E"], label: "Export this project" },
    ],
  },
  {
    title: "The board",
    items: [
      { keys: ["↑", "↓", "←", "→"], label: "Move selection" },
      { keys: ["⌘", "+"], label: "Larger tiles" },
      { keys: ["⌘", "−"], label: "Smaller tiles" },
      { keys: ["double-click"], label: "Replace a tile's image" },
      { keys: ["⌘", "C"], label: "Copy tile image" },
      { keys: ["⌘", "V"], label: "Paste into tile" },
      { keys: ["⌫"], label: "Remove tile image" },
    ],
  },
  {
    title: "Lists and tiers",
    items: [
      { keys: ["↑", "↓"], label: "Move selection" },
      { keys: ["⌫"], label: "Remove item" },
      { keys: ["Enter", "Space"], label: "Open tile menu" },
      { keys: ["Esc"], label: "Clear selection" },
    ],
  },
];

export const ShortcutsModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
}> = ({ isOpen, onClose }) => (
  <Modal
    modalKey="shortcuts"
    isOpen={isOpen}
    onClose={onClose}
    title="Shortcuts"
    className="max-w-md"
    contentClassName="p-0"
    onDone={onClose}
  >
    <div className="flex flex-col gap-6 px-4 py-4">
      {GROUPS.map((group) => (
        <SettingsSection key={group.title} title={group.title}>
          {group.items.map((item) => (
            <div
              key={item.label}
              className="flex items-center justify-between gap-4 px-4 py-2.5"
            >
              <span className="text-subheadline text-text">{item.label}</span>
              <KeyCaps keys={item.keys} />
            </div>
          ))}
        </SettingsSection>
      ))}
    </div>
  </Modal>
);
