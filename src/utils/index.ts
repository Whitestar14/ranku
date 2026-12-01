import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/** Registers the app's type scale with tailwind-merge, which would otherwise
 *  treat `text-body` as a colour. */
const FONT_SIZES = [
  "caption-2",
  "caption-1",
  "footnote",
  "subheadline",
  "callout",
  "body",
  "headline",
  "title-3",
  "title-2",
  "title-1",
  "large-title",
];

const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [{ text: FONT_SIZES }],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
