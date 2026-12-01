import React, { useRef, useState } from "react";
import { Eraser, MoreHorizontal, Pencil } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { PopoverMenu } from "@/components/ui/PopoverMenu";
import { pixelIcon } from "@/components/pixel/PixelIcon";

const TrashIcon = pixelIcon("trash");

interface ProjectActionsMenuProps {
  onRename: () => void;
  onClearAll: () => void;
  onDelete: () => void;
  canDelete: boolean;
}

/** The project's own overflow menu, kept out of the settings body. */
export const ProjectActionsMenu: React.FC<ProjectActionsMenuProps> = ({
  onRename,
  onClearAll,
  onDelete,
  canDelete,
}) => {
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState<{ x: number; y: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const handleOpen = () => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    setAnchor({ x: rect.right, y: rect.bottom });
    setOpen(true);
  };

  const handleClose = () => {
    setOpen(false);
    setAnchor(null);
  };

  return (
    <>
      <Button
        ref={triggerRef}
        variant="ghost"
        size="sm"
        iconOnly
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Project actions"
        onClick={() => (open ? handleClose() : handleOpen())}
        className="-my-1.5 -mr-1 md:my-0 md:mr-0"
      >
        <MoreHorizontal size={18} strokeWidth={2.2} />
      </Button>

      <PopoverMenu
        isOpen={open}
        onClose={handleClose}
        returnFocusRef={triggerRef}
        ariaLabel="Project actions"
        triggerPoint={
          anchor ? { ...anchor, anchor: "right", prefer: "below" } : null
        }
        actions={[
          { label: "Rename", icon: Pencil, onClick: onRename },
          { label: "Clear All Items", icon: Eraser, onClick: onClearAll },
          {
            label: "Delete Project",
            icon: TrashIcon,
            onClick: onDelete,
            variant: "danger",
            disabled: !canDelete,
            hint: canDelete ? undefined : "Last project can't be deleted",
            separator: true,
          },
        ]}
      />
    </>
  );
};
