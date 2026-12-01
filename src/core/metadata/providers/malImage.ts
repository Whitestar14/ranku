const MAL_CDN =
  /^https:\/\/cdn\.myanimelist\.net\/images\/(.+?)(?:l|m)?\.(jpg|jpeg|png)$/i;

export const malThumbnail = (url: string): string => {
  const match = MAL_CDN.exec(url);
  if (!match) return url;
  return `https://cdn.myanimelist.net/r/100x140/images/${match[1]}.${match[2]}`;
};
