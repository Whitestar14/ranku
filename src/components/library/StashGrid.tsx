import React, { useCallback, useState } from "react";
import { Images } from "lucide-react";
import { PixelIcon } from "@/components/pixel/PixelIcon";
import { EmptyState } from "@/components/ui/EmptyState";
import { ScrollRail } from "@/components/ui/ScrollRail";
import { PopoverMenu } from "@/components/ui/PopoverMenu";
import { dockImageActions, moveToAction } from "@/components/ui/imageActions";
import { LibraryItemCard } from "./LibraryItemCard";
import { openImageInfo } from "@/state/imageInfoState";
import { MENU_MAX_HEIGHT_CLASS } from "@/constants/layout";
import { motion, AnimatePresence } from "motion/react";
import { motion as motionPreset } from "@/lib/motion";
import { useImageTransferActions } from "@/hooks/useImageTransferActions";
import { imageFileName } from "@/utils/imageInfo";
import type { InboxItem } from "@/types";
import type { DockController } from "./dock/types";

export const StashGrid = React.memo<{ dock: DockController }>(({ dock }) => {
  const {
    currentItems,
    activeCollectionId,
    isAllView,
    usedOnBoard,
    selectedItemIds,
  } = dock;

  const { copyImage, downloadImage } = useImageTransferActions();
  /* One menu for the whole rail. A menu per card would mount a portal and a
     document listener for every poster in the library, most of which are never
     right-clicked. */
  const [menu, setMenu] = useState<{
    item: InboxItem;
    x: number;
    y: number;
  } | null>(null);

  const openItemMenu = useCallback((e: React.MouseEvent, item: InboxItem) => {
    /* A long press on a phone opens the context menu in the browser, but here
       it belongs to the drag gesture. Only a mouse may open the menu. */
    const pointerType = (e.nativeEvent as PointerEvent).pointerType;
    if (pointerType && pointerType !== "mouse") return;
    e.preventDefault();
    e.stopPropagation();
    setMenu({ item, x: e.clientX, y: e.clientY });
  }, []);

  const closeItemMenu = useCallback(() => setMenu(null), []);

  const menuItem = menu?.item;
  const canRemove = menuItem ? !usedOnBoard.has(menuItem.imageSrc) : false;

  const menuActions = menuItem
    ? dockImageActions({
        onDownload: () =>
          downloadImage(menuItem.imageSrc, imageFileName(menuItem.imageSrc)),
        onCopy: () => copyImage(menuItem.imageSrc),
        onImageInfo: () =>
          openImageInfo(
            {
              id: menuItem.id,
              imageSrc: menuItem.imageSrc,
              meta: menuItem.meta,
              createdAt: menuItem.createdAt,
            },
            {
              collectionName: isAllView
                ? dock.collections.find((collection) =>
                    collection.items.some((item) => item.id === menuItem.id),
                  )?.name
                : dock.collections.find(
                    (collection) => collection.id === activeCollectionId,
                  )?.name,
              isOnBoard: usedOnBoard.has(menuItem.imageSrc),
            },
          ),
        onRemove: canRemove ? () => dock.handleDeleteItem(menuItem) : undefined,
      })
    : [];

  /* Moving is a property of the image's place in the library, so it sits with
     the other library actions rather than in a toolbar that needs a selection
     first. */
  const moveActions = menuItem
    ? moveToAction(
        dock.collections,
        (collectionId) =>
          dock.moveItemsToCollection([menuItem.id], collectionId),
        isAllView ? undefined : activeCollectionId,
      )
    : [];

  const onUploadClick = () => dock.fileInputRef.current?.click();
  const key = isAllView ? "all" : activeCollectionId;

  return (
    <div className="relative flex-1 min-h-0 flex flex-col group/grid">
      <input
        type="file"
        ref={dock.fileInputRef}
        multiple
        className="hidden"
        accept="image/*"
        onChange={dock.onFileInputChange}
      />

      <AnimatePresence mode="wait">
        {currentItems.length === 0 ? (
          <motion.div
            key={`empty-state-${key}`}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.15 }}
            role="button"
            tabIndex={0}
            onClick={() => !isAllView && onUploadClick()}
            onKeyDown={(e) => {
              if (!isAllView && (e.key === "Enter" || e.key === " ")) {
                e.preventDefault();
                onUploadClick();
              }
            }}
            className={`m-3 flex-1 min-h-0 overflow-y-auto flex flex-col items-center justify-center
                        text-muted text-footnote font-medium select-none border border-dashed
                        border-hairline rounded-card card-veil p-3 md:m-4 md:p-4 transition-colors
                        ${
                          !isAllView
                            ? "cursor-pointer hover:border-primary hover:bg-hover hover:text-text"
                            : ""
                        }`}
          >
            <EmptyState
              className="flex-1 py-0"
              icon={
                isAllView ? (
                  <Images size={24} strokeWidth={1.8} />
                ) : (
                  <PixelIcon name="upload" size={24} />
                )
              }
              title={isAllView ? "Your library is empty" : "Nothing here yet"}
              description={
                isAllView
                  ? "Images you add here are available to every project."
                  : "Drag items here, or move them off a board."
              }
              action={
                !isAllView && (
                  <span className="text-caption-1 font-semibold text-primary/80 group-hover/grid:text-primary">
                    Tap to upload
                  </span>
                )
              }
            />
          </motion.div>
        ) : (
          <motion.div
            key={`items-${key}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="flex-1 min-h-0 flex flex-col"
          >
            <ScrollRail
              className="flex-1 min-h-0"
              scrollerClassName="h-full"
              align="center"
              contentClassName="px-4"
              persistKey={`dock-${key}`}
            >
              {!isAllView && (
                <button
                  type="button"
                  onClick={onUploadClick}
                  className="shrink-0 w-28 h-40 text-sm border border-dashed border-hairline rounded-tile
                             flex flex-col items-center justify-center text-muted
                             hover:text-primary hover:border-primary card-veil hover:bg-hover
                             transition-colors group mr-1.5"
                >
                  <span className="mb-3 transition-transform duration-200 group-hover:scale-110">
                    <PixelIcon name="upload" size={27} />
                  </span>
                  Upload
                </button>
              )}

              {/* `popLayout` lifts a removed card out of the flow at once, so
                  the cards to its right slide over rather than waiting for a
                  fade and then snapping across the gap. */}
              <AnimatePresence initial={false} mode="popLayout">
                {currentItems.map((item) => {
                  const isUsed = usedOnBoard.has(item.imageSrc);
                  const isSelected = selectedItemIds.has(item.id);

                  return (
                    <motion.div
                      layout
                      initial={{ opacity: 0, scale: 0.94 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{
                        opacity: 0,
                        scale: 0.94,
                        transition: { duration: 0.1 },
                      }}
                      transition={motionPreset.snappy}
                      key={`${key}-${item.id}`}
                      className="shrink-0 p-1.5"
                      style={{
                        contentVisibility: "auto",
                        containIntrinsicSize: "128px 176px",
                      }}
                    >
                      <LibraryItemCard
                        item={item}
                        isUsed={isUsed}
                        isSelected={isSelected}
                        isPlacing={dock.placement?.itemId === item.id}
                        isAllView={isAllView}
                        collectionId={
                          isAllView ? "all-images" : activeCollectionId
                        }
                        onItemClick={dock.handleItemClick}
                        onContextMenu={openItemMenu}
                        onDeleteItem={dock.handleDeleteItem}
                        onRecall={dock.handleRecall}
                      />
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </ScrollRail>
          </motion.div>
        )}
      </AnimatePresence>

      <PopoverMenu
        isOpen={!!menu}
        onClose={closeItemMenu}
        actions={[...menuActions, ...moveActions]}
        triggerPoint={menu ? { x: menu.x, y: menu.y, anchor: "left" } : null}
        ariaLabel="Image actions"
        className={`${MENU_MAX_HEIGHT_CLASS} overflow-y-auto scrollbar-ios`}
      />
    </div>
  );
});

StashGrid.displayName = "StashGrid";
