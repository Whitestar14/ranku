import React from "react";
import { PixelIcon } from "@/components/pixel/PixelIcon";

export interface AppImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src: string;
  /** Rendered when the picture cannot be loaded. */
  fallback?: React.ReactNode;
  noPlaceholder?: boolean;
  fit?: "cover" | "contain";
}

type Status = "loading" | "loaded" | "failed";
type Phase = 0 | 1;

interface Entry {
  status: Status;
  /** 0 asks with CORS where the host allows it; 1 asks plainly. */
  phase: Phase;
}

const PENDING: Entry = { status: "loading", phase: 0 };

const entries = new Map<string, Entry>();
const watchers = new Map<string, Set<() => void>>();

/** Cap to prevent object keys from ballooning too large */
const MAX_ENTRIES = 400;

const notify = (src: string) => watchers.get(src)?.forEach((fn) => fn());

const trim = () => {
  for (const src of entries.keys()) {
    if (entries.size <= MAX_ENTRIES) return;
    if (!watchers.has(src)) entries.delete(src);
  }
};

const patch = (src: string, next: Partial<Entry>) => {
  const current = entries.get(src) ?? PENDING;
  const merged = { ...current, ...next };
  if (merged.status === current.status && merged.phase === current.phase)
    return;
  entries.set(src, merged);
  trim();
  notify(src);
};

const read = (src: string): Entry => entries.get(src) ?? PENDING;

const watch = (src: string, fn: () => void) => {
  const set = watchers.get(src) ?? new Set<() => void>();
  set.add(fn);
  watchers.set(src, set);
  return () => {
    set.delete(fn);
    if (!set.size) watchers.delete(src);
  };
};

/** Drops one outcome, so the next mount asks the network again. */
const forgetImage = (src: string) => {
  if (entries.delete(src)) notify(src);
};

/**
 * Poster hosts that answer with permissive CORS headers. Loading their artwork
 * in CORS mode keeps the pixels readable, which is what lets an export inline a
 * tile's image from the copy already on screen.
 *
 * Only hosts that actually send `Access-Control-Allow-Origin` belong here.
 * AniList's CDN does not, so asking it for CORS failed the request outright.
 */
const CORS_READABLE_HOSTS = [/\.myanimelist\.net$/i];

type CrossOriginAttr = "anonymous" | "use-credentials" | "" | undefined;

const crossOriginFor = (
  src: string,
  requested?: CrossOriginAttr,
): CrossOriginAttr => {
  if (requested) return requested;
  try {
    const { hostname } = new URL(src);
    return CORS_READABLE_HOSTS.some((host) => host.test(hostname))
      ? "anonymous"
      : undefined;
  } catch {
    return undefined;
  }
};

const NoPreview: React.FC<{ className?: string }> = ({ className = "" }) => (
  <span
    className={`@container relative grid place-items-center overflow-hidden bg-surface-secondary text-faint ${className}`}
    aria-label="Image unavailable"
    role="img"
  >
    <span className="flex flex-col items-center gap-1 px-1 text-center leading-none">
      <PixelIcon name="broken" size={16} className="shrink-0" />
      <span className="hidden text-caption-2 font-medium leading-none select-none @[64px]:block">
        No preview
      </span>
    </span>
  </span>
);

export const AppImage: React.FC<AppImageProps> = ({
  src,
  fallback,
  noPlaceholder = false,
  fit = "cover",
  className = "",
  style,
  crossOrigin,
  onLoad,
  onError,
  ...props
}) => {
  const imgRef = React.useRef<HTMLImageElement>(null);
  const entry = React.useSyncExternalStore(
    React.useCallback((fn: () => void) => watch(src, fn), [src]),
    React.useCallback(() => read(src), [src]),
  );
  const asked =
    entry.phase === 0 ? crossOriginFor(src, crossOrigin) : crossOrigin;

  /* An image can finish before this commit's listeners are attached — a cache
     hit paints in the same frame. Settle against the element itself so the
     sheen never outlives the picture it belongs to. */
  React.useEffect(() => {
    const img = imgRef.current;
    if (!img || !img.complete || entry.status !== "loading") return;
    if (img.naturalWidth > 0) patch(src, { status: "loaded" });
    else if (entry.phase === 0 && asked) patch(src, { phase: 1 });
    else patch(src, { status: "failed" });
  }, [asked, entry.phase, entry.status, src]);

  /* A failure is not permanent: a moment offline should heal on a later mount
     rather than outlive the session. */
  React.useEffect(() => {
    if (entry.status !== "failed") return;
    const timer = window.setTimeout(() => forgetImage(src), 30_000);
    return () => window.clearTimeout(timer);
  }, [entry.status, src]);

  if (!src || entry.status === "failed") {
    if (fallback !== undefined) return <>{fallback}</>;
    return <NoPreview className={className} />;
  }

  return (
    <span className={`relative block overflow-hidden ${className}`}>
      <img
        {...props}
        ref={imgRef}
        /* A new phase is a new request, which the browser only makes for a new
           element. */
        key={entry.phase}
        src={src}
        crossOrigin={asked}
        draggable={false}
        referrerPolicy="no-referrer"
        className={`absolute inset-0 h-full w-full pointer-events-none transition-opacity duration-300 ease-standard ${
          fit === "contain" ? "object-contain" : "object-cover"
        }`}
        style={{
          ...style,
          opacity: entry.status === "loaded" ? (style?.opacity ?? 1) : 0,
        }}
        onLoad={(event) => {
          patch(src, { status: "loaded" });
          onLoad?.(event);
        }}
        onError={(event) => {
          /* One retry, without CORS, before calling it unavailable. */
          if (entry.phase === 0 && asked) {
            patch(src, { phase: 1 });
            return;
          }
          patch(src, { status: "failed" });
          onError?.(event);
        }}
      />
      {entry.status !== "loaded" && !noPlaceholder && (
        <span aria-hidden data-export-hide="" className="img-sheen" />
      )}
    </span>
  );
};
