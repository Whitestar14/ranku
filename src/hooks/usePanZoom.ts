import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { observeResize } from "@/utils/resizeObserver";

export interface PanZoomState {
  zoom: number;
  posX: number;
  posY: number;
}

export interface PanZoomOptions {
  /**
   * Route drag and pinch input into the placement. Tiles only display a saved
   * placement until they are selected for adjusting; a crop overlay always
   * edits one.
   */
  interactive?: boolean;
  /**
   * Whether the wheel zooms. Only the crop overlay wants that: on a board the
   * wheel belongs to the page.
   */
  wheel?: boolean;
  /** Called once per finished gesture, with the settled placement. */
  onCommit?: (placement: PanZoomState) => void;
}

const MIN_ZOOM = 0.02;
const MAX_ZOOM = 4;
const WHEEL_SENSITIVITY = 1.0018;

const clampZoom = (z: number) => Math.min(Math.max(MIN_ZOOM, z), MAX_ZOOM);
const clampPercent = (p: number) => Math.min(Math.max(0, p), 100);
const finite = (value: number | undefined, fallback: number) =>
  typeof value === "number" && Number.isFinite(value) ? value : fallback;

const readPlacement = (state: Partial<PanZoomState>): PanZoomState => ({
  zoom: clampZoom(finite(state.zoom, 1)),
  posX: clampPercent(finite(state.posX, 50)),
  posY: clampPercent(finite(state.posY, 50)),
});

/* The smallest scale that still covers the frame. It is the **largest** of the
   two ratios: choosing the smallest let a wide banner zoom out until the
   artwork no longer filled it, leaving a strip of background behind. */
const fitZoomFor = ({ boxW, boxH, coverW, coverH }: Geometry) =>
  Math.max(boxW / coverW, boxH / coverH);

interface Geometry {
  boxW: number;
  boxH: number;
  /** Size of the image once `object-fit: cover` has been applied. */
  coverW: number;
  coverH: number;
}

export function usePanZoom(
  initialState: Partial<PanZoomState> = {},
  containerRef: React.RefObject<HTMLElement | null>,
  { interactive = false, wheel = true, onCommit }: PanZoomOptions = {},
) {
  const [isInteracting, setIsInteracting] = useState(false);
  const [placement, setPlacement] = useState(() => readPlacement(initialState));
  const [geometry, setGeometry] = useState<Geometry | null>(null);

  /* The pointer handlers are rebuilt every render, but the commit fires from a
     pointerup that may land before React has re-rendered the last movement, so
     the latest placement is mirrored here. */
  const placementRef = useRef(placement);
  placementRef.current = placement;
  const didPan = useRef(false);
  const onCommitRef = useRef(onCommit);
  onCommitRef.current = onCommit;

  const zoomFloor = geometry ? fitZoomFor(geometry) : MIN_ZOOM;
  const zoomFloorRef = useRef(zoomFloor);
  zoomFloorRef.current = zoomFloor;
  const geometryRef = useRef<Geometry | null>(geometry);
  geometryRef.current = geometry;

  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const last = useRef<{ x: number; y: number } | null>(null);
  const pinch = useRef<{ distance: number; zoom: number } | null>(null);

  const setZoom = (value: number) =>
    setPlacement((prev) => ({
      ...prev,
      zoom: Math.min(Math.max(zoomFloorRef.current, value), MAX_ZOOM),
    }));

  const measure = useCallback(
    (size?: { width: number; height: number }) => {
      const box = containerRef.current;
      if (!box) return;

      const width = size?.width ?? box.clientWidth;
      const height = size?.height ?? box.clientHeight;
      const img = box.querySelector("img");
      const naturalW = img?.naturalWidth ?? 0;
      const naturalH = img?.naturalHeight ?? 0;
      if (!width || !height || !naturalW || !naturalH) return;
      const cover = Math.max(width / naturalW, height / naturalH);
      setGeometry({
        boxW: width,
        boxH: height,
        coverW: naturalW * cover,
        coverH: naturalH * cover,
      });
    },
    [containerRef],
  );

  useEffect(() => {
    const box = containerRef.current;
    if (!box) return;
    measure();
    const unobserve = observeResize(box, measure);
    const onLoad = () => measure();
    box.addEventListener("load", onLoad, true);

    /* A cached or inline image can finish decoding before the listener above
       exists, and nothing would ever ask for its size again. Asking the
       element directly closes that gap. */
    const img = box.querySelector("img");
    img?.addEventListener("load", onLoad);
    if (img?.complete) measure();

    return () => {
      unobserve();
      box.removeEventListener("load", onLoad, true);
      img?.removeEventListener("load", onLoad);
    };
  }, [measure, containerRef]);

  useEffect(() => {
    if (!geometry) return;
    setPlacement((prev) =>
      prev.zoom >= zoomFloor ? prev : { ...prev, zoom: zoomFloor },
    );
  }, [geometry, zoomFloor]);

  /* The placement a surface is given wins whenever it changes: a tile commits
     its own gesture and re-reads the result, and a crop saved while the tile is
     still selected has to show up too. The dependencies are the three values,
     so a pan in progress — which only touches local state — never triggers it. */
  const { zoom: inputZoom, posX: inputPosX, posY: inputPosY } = initialState;
  useEffect(() => {
    setPlacement(
      readPlacement({
        zoom: inputZoom,
        posX: inputPosX,
        posY: inputPosY,
      }),
    );
  }, [inputZoom, inputPosX, inputPosY]);

  const panRange = useMemo(() => {
    if (!geometry) return null;
    return {
      x: Math.max(0, (geometry.coverW * placement.zoom - geometry.boxW) / 2),
      y: Math.max(0, (geometry.coverH * placement.zoom - geometry.boxH) / 2),
    };
  }, [geometry, placement.zoom]);

  const imageStyle = useMemo<React.CSSProperties>(() => {
    const { zoom, posX, posY } = placement;
    if (!geometry) {
      /* Nothing has been measured yet, so there is no pan range to apply. CSS
         `object-position` moves the visible window the opposite way from the
         translate below, so using it here made a tile pan against the crop
         overlay that produced it. Centred is the only honest answer until the
         artwork's size is known. */
      return {
        objectPosition: "center",
        objectFit: "cover",
        transformOrigin: "center",
        transform: `scale(${zoom})`,
      };
    }
    const overflow = panRange ?? { x: 0, y: 0 };
    return {
      width: geometry.coverW,
      height: geometry.coverH,
      left: (geometry.boxW - geometry.coverW) / 2,
      top: (geometry.boxH - geometry.coverH) / 2,
      maxWidth: "none",
      objectFit: "fill",
      objectPosition: "center",
      transformOrigin: "center",
      transform: `translate(${((posX - 50) / 50) * overflow.x}px, ${
        ((posY - 50) / 50) * overflow.y
      }px) scale(${zoom})`,
    };
  }, [geometry, panRange, placement]);

  const panBy = (dx: number, dy: number) => {
    if (!panRange) return;
    didPan.current = true;
    setPlacement((prev) => ({
      zoom: prev.zoom,
      posX:
        panRange.x > 0
          ? clampPercent(prev.posX + (dx / panRange.x) * 50)
          : prev.posX,
      posY:
        panRange.y > 0
          ? clampPercent(prev.posY + (dy / panRange.y) * 50)
          : prev.posY,
    }));
  };

  const distanceBetweenPointers = () => {
    const [a, b] = [...pointers.current.values()];
    if (!a || !b) return 0;
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    didPan.current = false;
    /* Captured so a drag keeps tracking once the pointer leaves the frame —
       without it a fast pan stops following the cursor, and releasing outside
       never ends the gesture, which leaves the next drag jumping. */
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 1) {
      last.current = { x: e.clientX, y: e.clientY };
      setIsInteracting(true);
    } else {
      // A second finger cancels the drag and starts a pinch instead.
      last.current = null;
      pinch.current = {
        distance: distanceBetweenPointers(),
        zoom: placement.zoom,
      };
    }
    measure();
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.current.size >= 2) {
      const start = pinch.current;
      const distance = distanceBetweenPointers();
      if (start && start.distance > 0 && distance > 0) {
        setZoom(start.zoom * (distance / start.distance));
      }
      return;
    }

    const previous = last.current;
    if (!previous) return;
    last.current = { x: e.clientX, y: e.clientY };
    panBy(e.clientX - previous.x, e.clientY - previous.y);
  };

  const endPointer = (e: React.PointerEvent) => {
    const target = e.currentTarget as Element;
    if (target.hasPointerCapture?.(e.pointerId)) {
      target.releasePointerCapture?.(e.pointerId);
    }
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 0) {
      last.current = null;
      pinch.current = null;
      setIsInteracting(false);
      /* A gesture that actually moved something is worth persisting; a press
         that only selected the tile is not. */
      if (interactive && didPan.current) {
        onCommitRef.current?.(placementRef.current);
      }
    } else {
      pinch.current = null;
      const [remaining] = [...pointers.current.values()];
      last.current = remaining ?? null;
    }
  };

  useEffect(() => {
    if (!interactive || !wheel) return;
    const box = containerRef.current;
    if (!box) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();

      /* Wheel deltas arrive in pixels, lines or pages depending on the device;
         a line-mode delta of 3 used to feel like the wheel was dead. */
      const unit =
        e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? box.clientHeight : 1;
      const delta = e.deltaY * unit;

      /* Zoom about the pointer rather than the centre: whatever sits under the
         cursor stays put, which is the difference between aiming at a face and
         guessing where the middle of a 3:1 banner is. */
      const rect = box.getBoundingClientRect();
      const offsetX = e.clientX - (rect.left + rect.width / 2);
      const offsetY = e.clientY - (rect.top + rect.height / 2);

      setPlacement((prev) => {
        const next = Math.min(
          Math.max(zoomFloorRef.current, prev.zoom * WHEEL_SENSITIVITY ** -delta),
          MAX_ZOOM,
        );
        if (next === prev.zoom) return prev;

        const current = geometryRef.current;
        if (!current) return { ...prev, zoom: next };

        /* `imageStyle` applies the scale before the translate, so an image point
           at offset u from the centre lands at u * zoom + t. Solving for t at
           the new scale keeps the pointer's point in place. */
        const overflow = (cover: number, boxSize: number, z: number) =>
          Math.max(0, (cover * z - boxSize) / 2);
        const before = {
          x: overflow(current.coverW, current.boxW, prev.zoom),
          y: overflow(current.coverH, current.boxH, prev.zoom),
        };
        const after = {
          x: overflow(current.coverW, current.boxW, next),
          y: overflow(current.coverH, current.boxH, next),
        };
        const scale = next / prev.zoom;
        const tx = ((prev.posX - 50) / 50) * before.x;
        const ty = ((prev.posY - 50) / 50) * before.y;
        const nextTx = offsetX - (offsetX - tx) * scale;
        const nextTy = offsetY - (offsetY - ty) * scale;

        return {
          zoom: next,
          posX: clampPercent(
            after.x > 0 ? 50 + (nextTx / after.x) * 50 : 50,
          ),
          posY: clampPercent(
            after.y > 0 ? 50 + (nextTy / after.y) * 50 : 50,
          ),
        };
      });
    };
    box.addEventListener("wheel", onWheel, { passive: false });
    return () => box.removeEventListener("wheel", onWheel);
  }, [interactive, wheel, containerRef]);

  /** Back to the default framing: full cover, centred. */
  const resetPlacement = () => {
    setPlacement({ zoom: 1, posX: 50, posY: 50 });
    last.current = null;
    pinch.current = null;
  };

  return {
    isInteracting,
    zoom: placement.zoom,
    posX: placement.posX,
    posY: placement.posY,
    /** True while the artwork has room to move, so a drag means "pan". */
    canPan: !!panRange && (panRange.x > 0 || panRange.y > 0),
    /** Read by the click handler: a pan must not also select or deselect. */
    didPan,
    imageStyle,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp: endPointer,
    handlePointerCancel: endPointer,
    resetPlacement,
  };
}
