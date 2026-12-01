import React from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "motion/react";
import { ChevronRight } from "lucide-react";
import { motion as motionPreset } from "@/lib/motion";
import { PixelIcon } from "@/components/pixel/PixelIcon";
import { useOverlayStack } from "@/context/OverlayContext";

export type PopoverIcon = React.ComponentType<{
  size?: number;
  strokeWidth?: number;
  className?: string;
}>;

export interface PopoverAction {
  label: string;
  icon?: PopoverIcon;
  onClick?: (e: React.MouseEvent) => void;
  variant?: "default" | "danger";
  disabled?: boolean;
  /** Shown under the label; use for the reason an item is disabled. */
  hint?: string;
  /** Draws a divider above this item. */
  separator?: boolean;
  /** Marks the current choice, for menus that act as a picker. */
  selected?: boolean;
  /** A group of choices, revealed in a second menu beside this one. */
  submenu?: PopoverAction[];
}

interface PopoverMenuProps {
  isOpen: boolean;
  onClose: () => void;
  actions: PopoverAction[];
  className?: string;
  /** Parent-relative placement, used only when `triggerPoint` is null. */
  align?: "center" | "top" | "bottom";
  triggerPoint?: {
    x: number;
    y: number;
    /** Which edge of the menu touches the trigger point. Default "center". */
    anchor?: "center" | "left" | "right";
    /** Preferred side. Falls back to the other side if it has no room. */
    prefer?: "above" | "below";
  } | null;
  /** Focused on Escape / item select. Also treated as the trigger, so clicks
      on it don't count as "outside". */
  returnFocusRef?: React.RefObject<HTMLElement | null>;
  ariaLabel?: string;
  /** A submenu keeps focus where it is; only a root menu takes it. */
  autoFocus?: boolean;
  /** Pointer entry/exit of the menu surface, used to dismiss a submenu. */
  onPointerEnter?: () => void;
  onPointerLeave?: () => void;
}

const GAP = 12;
const PADDING = 12;

export const PopoverMenu: React.FC<PopoverMenuProps> = ({
  isOpen,
  onClose,
  actions,
  className = "",
  align = "center",
  triggerPoint = null,
  returnFocusRef,
  ariaLabel,
  autoFocus = true,
  onPointerEnter,
  onPointerLeave,
}) => {
  const isFixed = !!triggerPoint;
  const menuRef = React.useRef<HTMLDivElement>(null);
  const itemRefs = React.useRef<Array<HTMLButtonElement | null>>([]);
  const shouldRefocusRef = React.useRef(true);
  const overlayId = React.useRef(Symbol("popover"));
  const overlay = useOverlayStack();
  const [coords, setCoords] = React.useState<{
    left: number;
    top: number;
  } | null>(null);
  const [submenu, setSubmenu] = React.useState<{
    actions: PopoverAction[];
    x: number;
    y: number;
  } | null>(null);

  /* ---------- Submenu hover ---------- */
  /* A submenu follows the pointer, so it must also leave with it: a short
     grace period lets the pointer cross the gap into the submenu itself, and
     anything that is not the trigger or the submenu dismisses it. */
  const submenuTimer = React.useRef<number | null>(null);
  const cancelSubmenuClose = React.useCallback(() => {
    if (submenuTimer.current === null) return;
    window.clearTimeout(submenuTimer.current);
    submenuTimer.current = null;
  }, []);
  const scheduleSubmenuClose = React.useCallback(() => {
    cancelSubmenuClose();
    submenuTimer.current = window.setTimeout(() => {
      submenuTimer.current = null;
      setSubmenu(null);
    }, 140);
  }, [cancelSubmenuClose]);
  React.useEffect(() => () => cancelSubmenuClose(), [cancelSubmenuClose]);

  /* ---------- Positioning ---------- */
  React.useLayoutEffect(() => {
    if (!isOpen || !triggerPoint || !menuRef.current) {
      if (!isOpen) setCoords(null);
      return;
    }

    const rect = menuRef.current;
    const width = rect.offsetWidth;
    const height = rect.offsetHeight;
    const winW = document.documentElement.clientWidth;
    const winH = document.documentElement.clientHeight;

    // Horizontal: pre-clamped `left`, no translate needed.
    const anchor = triggerPoint.anchor ?? "center";
    let left = triggerPoint.x;
    if (anchor === "right") left -= width;
    else if (anchor === "center") left -= width / 2;
    left = Math.max(PADDING, Math.min(left, winW - width - PADDING));

    // Vertical: prefer the requested side, fall back to whichever has room.
    const prefer = triggerPoint.prefer ?? "above";
    const roomAbove = triggerPoint.y - PADDING >= height + GAP;
    const roomBelow = winH - triggerPoint.y - PADDING >= height + GAP;
    let openUp: boolean;
    if (prefer === "above" && roomAbove) openUp = true;
    else if (prefer === "below" && roomBelow) openUp = false;
    else if (roomAbove) openUp = true;
    else if (roomBelow) openUp = false;
    else openUp = triggerPoint.y > winH / 2;
    const top = openUp
      ? Math.max(PADDING, triggerPoint.y - GAP - height)
      : Math.min(triggerPoint.y + GAP, winH - height - PADDING);

    setCoords({ left, top });
  }, [isOpen, triggerPoint]);

  /* ---------- Reset refocus intent on every open ---------- */
  React.useEffect(() => {
    if (isOpen) shouldRefocusRef.current = true;
  }, [isOpen]);

  /* A submenu belongs to this menu, so it goes when the menu does. */
  React.useEffect(() => {
    if (isOpen) return;
    cancelSubmenuClose();
    setSubmenu(null);
  }, [isOpen, cancelSubmenuClose]);

  /* ---------- Return focus on close ---------- */
  React.useEffect(() => {
    if (isOpen) return;
    if (!shouldRefocusRef.current) return;
    returnFocusRef?.current?.focus();
  }, [isOpen, returnFocusRef]);

  /* ---------- Ownership while open ---------- */
  React.useEffect(() => {
    if (!isOpen) return;
    const pop = overlay.push(overlayId.current);
    /* Held through the exit so the backdrop click that dismissed this menu
       cannot also close the sheet it was opened from. */
    return () => {
      window.setTimeout(pop, 260);
    };
  }, [isOpen, overlay]);

  /* ---------- Click-outside ---------- */
  React.useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (menuRef.current?.contains(target)) return;
      // The trigger is "inside" for the purpose of closing.
      if (returnFocusRef?.current?.contains(target)) return;
      if (!overlay.isTop(overlayId.current)) return;
      shouldRefocusRef.current = false;
      onClose();
    };
    document.addEventListener("mousedown", handleOutside, true);
    document.addEventListener("touchstart", handleOutside, true);
    return () => {
      document.removeEventListener("mousedown", handleOutside, true);
      document.removeEventListener("touchstart", handleOutside, true);
    };
  }, [isOpen, onClose, returnFocusRef, overlay]);

  /* ---------- Focus first enabled item on open ---------- */
  React.useEffect(() => {
    if (!isOpen || !autoFocus) return;
    const id = requestAnimationFrame(() => {
      const first = itemRefs.current.find(
        (el): el is HTMLButtonElement => !!el && !el.disabled,
      );
      first?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(id);
  }, [isOpen, autoFocus]);

  /* ---------- Keyboard ---------- */
  const onMenuKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      shouldRefocusRef.current = true;
      onClose();
      return;
    }

    const enabled = itemRefs.current.filter(
      (el): el is HTMLButtonElement => !!el && !el.disabled,
    );
    if (enabled.length === 0) return;

    const active = document.activeElement as HTMLElement | null;
    const idx = enabled.indexOf(active as HTMLButtonElement);

    if (e.key === "ArrowDown") {
      e.preventDefault();
      enabled[(idx + 1) % enabled.length]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      enabled[(idx - 1 + enabled.length) % enabled.length]?.focus();
    } else if (e.key === "Home") {
      e.preventDefault();
      enabled[0]?.focus();
    } else if (e.key === "End") {
      e.preventDefault();
      enabled[enabled.length - 1]?.focus();
    } else if (e.key === "Tab") {
      e.preventDefault();
    }
  };

  /* A divider is drawn where an action asks for one; the menu never guesses. */
  const renderSeparator = (i: number, action: PopoverAction) =>
    i > 0 && !!action.separator;

  const openSubmenu = (
    groups: PopoverAction[],
    element: HTMLElement,
  ) => {
    cancelSubmenuClose();
    const rect = element.getBoundingClientRect();
    setSubmenu({ actions: groups, x: rect.right + 2, y: rect.top });
  };

  const style: React.CSSProperties = isFixed
    ? {
        position: "fixed",
        left: coords?.left ?? triggerPoint?.x,
        top: coords?.top ?? triggerPoint?.y,
        opacity: coords ? 1 : 0,
        pointerEvents: coords ? "auto" : "none",
        zIndex: 150,
      }
    : {};

  const content = (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          ref={menuRef}
          role="menu"
          tabIndex={-1}
          aria-label={ariaLabel}
          initial={{ opacity: 0, scale: 0.9, y: 4 }}
          animate={{ opacity: coords ? 1 : 0, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96 }}
          transition={motionPreset.sheet}
          style={style}
          onPointerEnter={() => {
            cancelSubmenuClose();
            onPointerEnter?.();
          }}
          onPointerLeave={() => {
            scheduleSubmenuClose();
            onPointerLeave?.();
          }}
          onKeyDown={onMenuKeyDown}
          className={`popover-menu w-max min-w-50 material-popover squircle rounded-tile
            flex flex-col p-1 outline-none ${
              isFixed
                ? ""
                : "absolute left-1/2 -translate-x-1/2 " +
                  (align === "top"
                    ? "bottom-full mb-2"
                    : align === "bottom"
                      ? "top-full mt-2"
                      : "top-1/2 -translate-y-1/2")
            } ${className}`}
        >
          {actions.map((action, i) => (
            <React.Fragment key={`${action.label}-${i}`}>
              {renderSeparator(i, action) && (
                <div
                  aria-hidden
                  className="h-px mx-3 my-0.5"
                  style={{ backgroundColor: "var(--material-hairline)" }}
                />
              )}
              <button
                ref={(el) => {
                  itemRefs.current[i] = el;
                }}
                type="button"
                role={
                  action.selected === undefined ? "menuitem" : "menuitemradio"
                }
                aria-checked={action.selected}
                aria-haspopup={action.submenu ? "menu" : undefined}
                aria-expanded={
                  action.submenu ? submenu?.actions === action.submenu : undefined
                }
                disabled={action.disabled}
                onPointerEnter={(e) => {
                  if (action.submenu && !action.disabled) {
                    openSubmenu(action.submenu, e.currentTarget);
                    return;
                  }
                  /* Pointing at any other item means the pointer has left the
                     submenu's trigger, so the submenu goes. */
                  if (submenu) scheduleSubmenuClose();
                }}
                onFocus={(e) => {
                  if (action.submenu && !action.disabled) {
                    openSubmenu(action.submenu, e.currentTarget);
                    return;
                  }
                  if (submenu) scheduleSubmenuClose();
                }}
                onClick={(e) => {
                  if (action.disabled) return;
                  e.stopPropagation();
                  shouldRefocusRef.current = true;
                  if (action.submenu) {
                    openSubmenu(action.submenu, e.currentTarget);
                    return;
                  }
                  action.onClick?.(e);
                  onClose();
                }}
                className={`flex items-center justify-between gap-4 min-h-9 px-3.5 rounded-control
                  text-subheadline font-normal transition-colors duration-100 outline-none
                  focus-visible:outline-none
                  ${
                    action.variant === "danger"
                      ? "text-destructive hover:bg-destructive/12 focus-visible:bg-destructive/12 active:bg-destructive/20"
                      : "text-text hover:bg-hover focus-visible:bg-hover active:bg-hover"
                  }
                  ${
                    action.disabled
                      ? "cursor-not-allowed opacity-40 hover:bg-transparent focus-visible:bg-transparent"
                      : ""
                  }`}
              >
                <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
                  <span className="block truncate">{action.label}</span>
                  {action.hint && (
                    <span className="block truncate text-caption-1 text-muted">
                      {action.hint}
                    </span>
                  )}
                </span>
                {action.selected ? (
                  <PixelIcon
                    name="check"
                    size={16}
                    className="shrink-0 text-primary"
                  />
                ) : action.submenu ? (
                  <ChevronRight
                    size={15}
                    className="shrink-0 text-muted"
                    aria-hidden
                  />
                ) : (
                  action.icon && (
                    <action.icon
                      size={17}
                      strokeWidth={1.8}
                      className={
                        action.variant === "danger"
                          ? "shrink-0 text-destructive"
                          : "shrink-0 text-muted"
                      }
                    />
                  )
                )}
              </button>
            </React.Fragment>
          ))}
        </motion.div>
      )}
    </AnimatePresence>
  );

  const submenuMenu = submenu && (
    <PopoverMenu
      isOpen
      autoFocus={false}
      onPointerEnter={cancelSubmenuClose}
      onPointerLeave={scheduleSubmenuClose}
      onClose={() => setSubmenu(null)}
      ariaLabel={ariaLabel ? `${ariaLabel} submenu` : undefined}
      triggerPoint={{
        x: submenu.x,
        y: submenu.y,
        anchor: "left",
        prefer: "below",
      }}
      actions={submenu.actions.map((action) => ({
        ...action,
        onClick: (e) => {
          action.onClick?.(e);
          onClose();
        },
      }))}
    />
  );

  return (
    <>
      {isFixed ? createPortal(content, document.body) : content}
      {submenuMenu}
    </>
  );
};
