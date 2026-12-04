import React, { useEffect, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { ModalActions } from "@/components/ui/ModalActions";
import { Toggle } from "@/components/ui/Toggle";
import type { ConfirmToggle } from "@/state/modalState";

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  toggle?: ConfirmToggle;
  onConfirm: (checked: boolean) => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  isOpen,
  title,
  message,
  toggle,
  onConfirm,
  onCancel,
}) => {
  const [checked, setChecked] = useState(toggle?.defaultOn ?? false);

  useEffect(() => {
    if (isOpen) setChecked(toggle?.defaultOn ?? false);
  }, [isOpen, toggle]);

  return (
    <Modal
      modalKey="confirm"
      isOpen={isOpen}
      onClose={onCancel}
      variant="action"
      title={title}
      description={message}
      footer={
        <ModalActions
          actions={[
            { label: "Cancel", tone: "muted", onClick: onCancel },
            {
              label: "Confirm",
              tone: "danger",
              onClick: () => onConfirm(checked),
            },
          ]}
        />
      }
    >
      {toggle ? (
        <div className="rounded-control bg-surface-secondary/60 -mx-2 mt-2 flex items-center justify-between gap-3 px-3 py-2.5 text-left">
          <div className="min-w-0">
            <p className="text-footnote text-text leading-snug font-medium">
              {toggle.label}
            </p>
            {toggle.hint && (
              <p className="text-caption-1 text-muted mt-0.5 leading-snug">
                {toggle.hint}
              </p>
            )}
          </div>
          <Toggle
            checked={checked}
            onCheckedChange={setChecked}
            aria-label={toggle.label}
          />
        </div>
      ) : undefined}
    </Modal>
  );
};
