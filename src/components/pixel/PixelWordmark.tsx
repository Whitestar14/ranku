import React from "react";
import { PixelText } from "@/components/pixel/PixelText";

/** The Ranku wordmark in the shared bitmap alphabet. */
export const PixelWordmark: React.FC<{
  /** Defaults to the app's working name. */
  word?: string;
  /**
   * Rendered height in px. Prefer a whole multiple of the 7px grid (7, 14, 21)
   * so every pixel lands on a whole device pixel and none of them look fatter
   * than their neighbours.
   */
  height?: number;
  className?: string;
}> = ({ word = "RANKU", height = 14, className }) => (
  <PixelText
    text={word}
    height={height}
    className={className}
    label={word.toUpperCase()}
  />
);
