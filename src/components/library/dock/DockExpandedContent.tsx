import React from "react";
import { CollectionPickerPanel } from "../CollectionPickerPanel";
import { StashToolbar } from "../StashToolbar";
import { StashGrid } from "../StashGrid";
import { SettingsDockPanel } from "../SettingsDockPanel";
import { SearchPanel } from "@/components/SearchPanel";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { PixelIcon } from "@/components/pixel/PixelIcon";
import { DockHeader } from "./DockHeader";
import type { DockController } from "./types";

interface DockExpandedContentProps {
  dock: DockController;
  /** Focus the search field once, right after the dock is opened onto it. */
  autoFocusSearch: boolean;
  requestConfirm?: (
    title: string,
    message: string,
    onConfirm: () => void,
  ) => void;
  onOpenAbout?: () => void;
}

export const DockExpandedContent: React.FC<DockExpandedContentProps> = ({
  dock,
  autoFocusSearch,
  requestConfirm,
  onOpenAbout,
}) => {
  const startRename = (id: string, name: string) => {
    dock.setEditingNameId(id);
    dock.setTempName(name);
  };

  if (dock.dockSurface === "settings") {
    return (
      <div className="flex flex-col w-full h-full grow-0 shrink-0 animate-in fade-in duration-300">
        <DockHeader title="Settings" onCollapse={dock.toggleExpand} />
        <SettingsDockPanel
          requestConfirm={requestConfirm}
          onOpenAbout={onOpenAbout}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col w-full h-full grow-0 shrink-0 animate-in fade-in duration-300">
      <DockHeader title="Library" onCollapse={dock.toggleExpand}>
        {/* `hug` + Title Case so these read as the same control as every other
            segmented switch in the app. */}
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

      <div className="flex-1 overflow-hidden relative flex flex-col min-h-0 bg-surface-secondary">
        <div className="flex-1 min-h-0 flex flex-col relative">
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

          {/* One tab at a time. The hidden one used to stay mounted and kept
              a full row of decoded posters alive behind the other. */}
          {dock.activeTab === "search" && (
            <div className="flex flex-1 min-h-0 flex-col px-4 pt-2 pb-2">
              <SearchPanel
                query={dock.searchQuery}
                onQueryChange={dock.setSearchQuery}
                mode={dock.searchMode}
                onModeChange={dock.setSearchMode}
                onAdd={dock.handleSmartAdd}
                usedImageSrcs={dock.usedImageSrcs}
                autoFocus={autoFocusSearch}
                imageSource={dock.searchSource}
                onImageSourceChange={dock.setSearchSource}
              />
            </div>
          )}

          {dock.activeTab === "stash" && (
            <div className="flex flex-1 min-h-0 flex-col">
              <StashToolbar dock={dock} />
              <StashGrid dock={dock} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
