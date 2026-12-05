import React, { useEffect, useId, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/utils";
import { X } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { useFocusTrap } from "@/hooks/useFocusTrap";
import { useOverlayStack } from "@/context/OverlayContext";
import { useIsTopModal, useModalStack } from "@/state/modalStack";
import { Button } from "./Button";

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  /** Rows and bars that draw their own dividers and padding. */
  footerFlush?: boolean;
  /** The compact alert/sheet used for confirmations. */
  variant?: "panel" | "action";
  /** Compact alerts can share the panel's own entrance. */
  ariaLabel?: string;
  className?: string;
  contentClassName?: string;
  /** The content owns its scrolling — a pinned block above a list, say. */
  contentScroll?: boolean;
  headerAction?: React.ReactNode;
  /** A control on the header's left corner, opposite the Done affordance. */
  headerLeading?: React.ReactNode;
  /** The standard ghost "Done" in the header's right corner. */
  onDone?: () => void;
  showClose?: boolean;
  /** Identity on the app's modal stack. */
  modalKey?: string;
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  description,
  children,
  footer,
  footerFlush = false,
  variant = "panel",
  ariaLabel,
  className,
  contentClassName,
  contentScroll = true,
  headerAction,
  headerLeading,
  onDone,
  showClose = false,
  modalKey,
}) => {
  const instanceKey = useId();
  const stackKey = modalKey ?? instanceKey;
  const pushModal = useModalStack((s) => s.push);
  const removeModal = useModalStack((s) => s.remove);
  const isTop = useIsTopModal(stackKey);

  useLayoutEffect(() => {
    if (!isOpen) return;
    pushModal(stackKey);
    return () => removeModal(stackKey);
  }, [isOpen, stackKey, pushModal, removeModal]);

  const visible = isOpen && isTop;
  const headerSlot =
    headerAction ??
    (onDone ? (
      <Button
        variant="ghostPrimary"
        size="md"
        onClick={onDone}
        className="px-3 text-body"
      >
        Done
      </Button>
    ) : null);
  const isAction = variant === "action";
  const panelRef = useRef<HTMLDivElement>(null);
  const overlayId = useRef(Symbol("modal"));
  const overlay = useOverlayStack();
  useFocusTrap(panelRef, visible, { autoFocus: false });
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!isOpen) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;

    const pop = overlay.push(overlayId.current);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && overlay.isTop(overlayId.current)) {
        onCloseRef.current();
      }
    };
    document.addEventListener("keydown", onKeyDown);

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const panel = panelRef.current;
    if (panel && !panel.contains(document.activeElement)) {
      panel.focus({ preventScroll: true });
    }

    return () => {
      pop();
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus?.({ preventScroll: true });
    };
  }, [isOpen, overlay]);

  return createPortal(
    <AnimatePresence>
      {visible && (
        /* The shell must be the direct child, or the panel's exit never runs. */
        <motion.div
          key="modal-shell"
          className="fixed inset-0 z-modal flex items-center justify-center overflow-hidden p-4 sm:p-6"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12, ease: "linear" }}
            className="absolute inset-0 bg-overlay"
            onClick={() => {
              if (overlay.isTop(overlayId.current)) onClose();
            }}
          />

          <motion.div
            ref={panelRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={ariaLabel ?? title}
            initial={{ opacity: 0, scale: 0.96, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{
              opacity: 0,
              scale: 0.98,
              y: 2,
              transition: {
                duration: 0.15,
                ease: "easeIn",
              },
            }}
            transition={{
              duration: 0.25,
              ease: [0.22, 1, 0.36, 1],
            }}
            className={cn(
              "relative flex max-h-[85dvh] w-full flex-col overflow-hidden outline-none",
              "material-thick squircle rounded-panel",
              isAction ? "max-w-70" : "max-w-100",
              className,
            )}
          >
            {title &&
              (isAction ? (
                <div className="relative shrink-0 px-3 pt-5 pb-1 text-center">
                  <h2 className="line-clamp-2 text-body leading-tight font-semibold wrap-break-word text-text">
                    {title}
                  </h2>
                  {description && (
                    <p className="mt-1 line-clamp-3 text-footnote leading-snug wrap-break-word text-muted">
                      {description}
                    </p>
                  )}
                </div>
              ) : (
                <div className="relative shrink-0 border-b border-hairline px-12 pt-4 pb-3 text-center">
                  <h2 className="truncate text-headline font-semibold text-text">
                    {title}
                  </h2>
                  {description && (
                    <p className="mt-0.5 line-clamp-2 text-footnote leading-snug wrap-break-word text-muted">
                      {description}
                    </p>
                  )}
                  {headerSlot && (
                    <div className="absolute top-2.5 right-3 flex items-center">
                      {headerSlot}
                    </div>
                  )}
                  {headerLeading && (
                    <div className="absolute top-2 left-2 flex items-center">
                      {headerLeading}
                    </div>
                  )}
                  {showClose && (
                    <button
                      type="button"
                      onClick={onClose}
                      aria-label="Close"
                      className="touch-target absolute top-2 left-2 flex h-8 w-8 items-center justify-center rounded-full text-muted transition-colors hover:bg-hover hover:text-text"
                    >
                      <X className="h-4 w-4" strokeWidth={2.4} />
                    </button>
                  )}
                </div>
              ))}

            {children != null && (
              <div
                className={cn(
                  isAction ? "px-5 pb-4" : "px-5 py-4",
                  "min-h-0",
                  contentScroll && "scrollbar-ios overflow-y-auto",
                  contentClassName,
                )}
              >
                {children}
              </div>
            )}

            {footer &&
              (isAction || footerFlush ? (
                <div className="shrink-0 pt-3">{footer}</div>
              ) : (
                <div className="flex shrink-0 flex-col gap-2 border-t border-hairline px-4 py-3">
                  {footer}
                </div>
              ))}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
};
