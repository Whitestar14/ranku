/** Short cache key; data URLs are too large to use as Map keys. */
export const imageKey = (src: string): string => {
  if (src.length <= 256) return src;

  let hash = 2166136261;
  for (let i = 0; i < src.length; i += 1) {
    hash ^= src.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `${src.length}:${(hash >>> 0).toString(36)}`;
};
