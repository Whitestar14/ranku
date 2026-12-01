const MOBILE_QUERY = "(max-width: 767px)";

export const isMobileViewport = (): boolean =>
  typeof window !== "undefined" && window.matchMedia(MOBILE_QUERY).matches;
