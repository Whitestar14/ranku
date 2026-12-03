import React from "react";
import { PopoverMenu } from "@/components/ui/PopoverMenu";
import { UrlInputModal } from "@/components/ui/UrlInputModal";
import type { PosterInteraction } from "@/components/poster/PosterArt";

export const CellOverlays: React.FC<{ tile: PosterInteraction }> = ({
  tile,
}) => (
  <>
    <input
      ref={tile.fileInputRef}
      type="file"
      accept="image/*"
      className="hidden"
      onChange={tile.handleFileChange}
    />

    {tile.isMenuOpen && (
      <PopoverMenu
        isOpen
        onClose={tile.closeMenu}
        actions={tile.actions}
        triggerPoint={tile.anchor}
      />
    )}

    {tile.isUrlModalOpen && (
      <UrlInputModal
        isOpen
        onClose={tile.closeUrlModal}
        onSubmit={tile.submitUrl}
      />
    )}
  </>
);
