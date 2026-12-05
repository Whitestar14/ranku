/** The poster card both library rails draw. */
export const MEDIA_CARD =
  "relative group shrink-0 w-28 h-40 rounded-tile overflow-hidden " +
  "cursor-grab active:cursor-grabbing";

/** Cards are 3:4, whatever frame the board uses. */
export const MEDIA_CARD_ASPECT = "3:4";

/** Affordance while a sibling card is hovered. */
export const MEDIA_CARD_HOVER = "hover:ring-primary/60 hover:scale-102";

/** The card that left the rail for a drag. */
export const MEDIA_CARD_DRAGGING = "opacity-50 scale-95 ring-accent-green";
