import { useMemo } from "react";
import { useStore } from "@/store/useStore";
import { IMAGE_KEY_SEPARATOR, boardImageKey } from "@/utils/storeUtils";

/**
 * Derived sets for inbox search checkmarks and stash gray-out.
 */
export function useImagePresenceSets() {
  const collections = useStore((s) => s.inbox.collections);

  const boardSources = useStore((s) => {
    const rank = s.ranks[s.activeRankId];
    return rank ? boardImageKey(rank) : "";
  });

  return useMemo(() => {
    const inboxImageSet = new Set<string>();
    collections.forEach((collection) =>
      collection.items.forEach((item) => inboxImageSet.add(item.imageSrc)),
    );

    const boardImageSet = new Set<string>(
      boardSources ? boardSources.split(IMAGE_KEY_SEPARATOR) : [],
    );

    return { inboxImageSet, boardImageSet };
  }, [collections, boardSources]);
}
