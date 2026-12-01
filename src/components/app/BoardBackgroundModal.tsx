import React, { useRef, useState } from "react";
import { Crop as CropIcon, Trash2 } from "lucide-react";
import { PixelIcon } from "@/components/pixel/PixelIcon";
import { useShallow } from "zustand/react/shallow";
import { Modal } from "@/components/ui/Modal";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { AppImage } from "@/components/ui/AppImage";
import { useStore } from "@/store/useStore";
import { useCropState } from "@/state/cropState";
import { readFileAsDataURL } from "@/utils/imageFile";
import { useToast } from "@/context/ToastContext";
import { Button } from "@ui/Button";

export const BoardBackgroundModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  /** Called when the crop overlay closes, so this sheet can come back. */
  onReopen?: () => void;
}> = ({ isOpen, onClose, onReopen }) => {
  const addToast = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const project = useStore(
    useShallow((s) => {
      const rank = s.ranks[s.activeRankId];
      return rank
        ? { background: rank.background, aspectRatio: rank.aspectRatio }
        : null;
    }),
  );
  const libraryImages = useStore(
    useShallow((s) =>
      s.inbox.collections.flatMap((c) => c.items.map((i) => i.imageSrc)),
    ),
  );
  const updateActiveRank = useStore((s) => s.updateActiveRank);
  const openCrop = useCropState((s) => s.open);

  const picked =
    project?.background.kind === "image" ? project.background : null;

  const apply = (src: string) => {
    const isFirstPicture = picked === null;
    updateActiveRank({ background: { kind: "image", src } });
    if (!isFirstPicture) onClose();
  };

  const readFile = (file: File | undefined) => {
    if (!file) return;
    void readFileAsDataURL(file)
      .then(apply)
      .catch(() => addToast("error", "Could not read that image"));
  };

  const adjustFraming = () => {
    if (!picked) return;
    onClose();
    openCrop({
      imageSrc: picked.src,
      aspectRatio: project?.aspectRatio ?? "1:1",
      zoom: picked.crop?.zoom ?? 1,
      posX: picked.crop?.x,
      posY: picked.crop?.y,
      onSave: ({ zoom, posX, posY }) =>
        updateActiveRank({
          background: {
            kind: "image",
            src: picked.src,
            crop: { zoom, x: Math.round(posX), y: Math.round(posY) },
          },
        }),
      /* Framing is a step inside choosing a background, not a detour out of
         it: however the crop ends, the picker comes back. */
      onClose: () => onReopen?.(),
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Background"
      description="Choose a local image or pick one from your Library."
    >
      <div className="flex flex-col gap-4">
        {picked && (
          <div className="relative h-24 w-full overflow-hidden rounded-card bg-surface-secondary">
            <AppImage
              src={picked.src}
              alt=""
              className="h-full w-full"
              style={{
                objectPosition: `${picked.crop?.x ?? 50}% ${
                  picked.crop?.y ?? 50
                }%`,
                transform: `scale(${picked.crop?.zoom ?? 1})`,
              }}
            />
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center gap-3">
              <Button
                variant="gray"
                size="lg"
                iconOnly
                expandTap={false}
                aria-label="Adjust framing"
                title="Adjust framing"
                onClick={adjustFraming}
              >
                <CropIcon size={24} />
              </Button>
              <Button
                variant="gray"
                size="lg"
                iconOnly
                expandTap={false}
                title="Remove Background"
                aria-label="Remove background"
                onClick={() =>
                  updateActiveRank({ background: { kind: "auto" } })
                }
              >
                <Trash2 size={24} />
              </Button>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(event) => {
            event.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={(event) => {
            event.preventDefault();
            setIsDragOver(false);
            readFile(event.dataTransfer.files?.[0]);
          }}
          className={`group flex w-full flex-col items-center justify-center gap-1.5
            rounded-card border border-dashed px-4 py-6 text-center transition-colors
            card-veil duration-150 ${
              isDragOver
                ? "border-primary bg-primary/10"
                : "border-hairline hover:border-primary hover:bg-hover"
            }`}
        >
          <span
            aria-hidden
            className={`mb-1 text-muted transition-transform duration-200 ${
              isDragOver ? "scale-110 text-primary" : "group-hover:scale-105"
            }`}
          >
            <PixelIcon name="upload" size={26} />
          </span>
          <span className="text-subheadline font-medium text-text">
            {isDragOver ? "Drop image" : "Drop an image here"}
          </span>
          <span className="text-footnote text-faint">or click to browse</span>
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(event) => {
            readFile(event.target.files?.[0]);
            event.currentTarget.value = "";
          }}
        />

        <div className="flex flex-col gap-2">
          <SectionLabel>From the library</SectionLabel>
          {libraryImages.length === 0 ? (
            <p className="text-footnote text-faint">
              Nothing in the library yet.
            </p>
          ) : (
            <div className="grid max-h-52 grid-cols-5 gap-1.5 overflow-y-auto scrollbar-ios p-0.5">
              {libraryImages.map((src) => (
                <button
                  key={src}
                  type="button"
                  aria-label="Use this image as the background"
                  onClick={() => apply(src)}
                  className={`relative aspect-3/4 rounded-mini overflow-hidden squircle transition-transform
                             duration-150 hover:scale-[1.04] active:scale-95 ${
                               picked?.src === src
                                 ? "shadow-[0_0_0_2px_var(--color-primary)]"
                                 : ""
                             }`}
                  style={{ borderRadius: "var(--radius-mini)" }}
                >
                  <AppImage
                    src={src}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="absolute inset-0 h-full w-full"
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
};
