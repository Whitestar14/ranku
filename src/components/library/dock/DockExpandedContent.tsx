import React from "react";
import { CollectionPickerPanel } from "../CollectionPickerPanel";
import { StashToolbar } from "../StashToolbar";
import { StashGrid } from "../StashGrid";
import { SearchPanel } from "@/components/SearchPanel";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { PixelIcon } from "@/components/pixel/PixelIcon";
import { DockHeader } from "./DockHeader";
import type { DockController } from "./types";

interface DockExpandedContentProps {
  dock: DockController;
  /** Focus the search field once, right after the dock is opened onto it. */
  autoFocusSearch: boolean;
}

export const DockExpandedContent: React.FC<DockExpandedContentProps> = ({
  dock,
  autoFocusSearch,
}) => {
  const startRename = (id: string, name: string) => {
    dock.setEditingNameId(id);
    dock.setTempName(name);
  };

  return (
    <div className="animate-in fade-in flex h-full w-full shrink-0 grow-0 flex-col duration-300">
      <DockHeader title="Library" onCollapse={dock.toggleExpand}>
        <div onClick={(e) => e.stopPropagation()}>
          <SegmentedControl
            hug
            value={dock.activeTab === "picker" ? "search" : dock.activeTab}
            onChange={(val) => {
              dock.setActiveTab(val as "stash" | "search");
              dock.setIsExpanded(true);
            }}
            options={[
              {
                value: "stash",
                label: "Stash",
                icon: <PixelIcon name="image" size={14} />,
              },
              {
                value: "search",
                label: "Search",
                icon: <PixelIcon name="search" size={14} />,
              },
            ]}
          />
        </div>
      </DockHeader>

      <div className="bg-surface-secondary relative flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="relative flex min-h-0 flex-1 flex-col">
          {dock.activeTab === "picker" && (
            <CollectionPickerPanel
              collections={dock.collections}
              lastTargetCollectionId={dock.lastTargetCollectionId}
              editingNameId={dock.editingNameId}
              tempName={dock.tempName}
              onBack={() => dock.setActiveTab("search")}
              onPickCollection={dock.handleCollectionPick}
              onAddCollection={dock.addCollection}
              onStartRename={startRename}
              onTempNameChange={dock.setTempName}
              onCommitRename={dock.commitCollectionRename}
              onCancelRename={() => dock.setEditingNameId(null)}
            />
          )}

          {dock.activeTab === "search" && (
            <div className="flex min-h-0 flex-1 flex-col px-4 pt-2 pb-2">
              <SearchPanel
                query={dock.searchQuery}
                onQueryChange={dock.setSearchQuery}
                mode={dock.searchMode}
                onModeChange={dock.setSearchMode}
                onAdd={dock.handleSmartAdd}
                onRemoveFromLibrary={dock.removeByImageSrc}
                onChangeCollection={dock.openCollectionPicker}
                usedImageSrcs={dock.usedImageSrcs}
                autoFocus={autoFocusSearch}
                imageSource={dock.searchSource}
                onImageSourceChange={dock.setSearchSource}
              />
            </div>
          )}

          {dock.activeTab === "stash" && (
            <div className="flex min-h-0 flex-1 flex-col">
              <StashToolbar dock={dock} />
              <StashGrid dock={dock} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
