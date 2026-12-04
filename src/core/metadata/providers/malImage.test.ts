import { describe, expect, it } from "vitest";
import { malThumbnail } from "./malImage";

describe("malThumbnail", () => {
  it("asks the CDN for the small rendition of a large poster", () => {
    expect(
      malThumbnail("https://cdn.myanimelist.net/images/anime/4/19644l.jpg"),
    ).toBe("https://cdn.myanimelist.net/r/100x140/images/anime/4/19644.jpg");
  });

  it("rewrites the standard poster path too", () => {
    expect(
      malThumbnail("https://cdn.myanimelist.net/images/anime/4/19644.jpg"),
    ).toBe("https://cdn.myanimelist.net/r/100x140/images/anime/4/19644.jpg");
  });

  it("keeps the extension", () => {
    expect(
      malThumbnail("https://cdn.myanimelist.net/images/characters/1/19644.png"),
    ).toBe(
      "https://cdn.myanimelist.net/r/100x140/images/characters/1/19644.png",
    );
  });

  /* The rendition service closes the connection for a WebP path, so a poster
     must keep the URL it came with rather than being rewritten into a 404. */
  it("leaves a WebP poster alone", () => {
    const webp = "https://cdn.myanimelist.net/images/anime/4/19644l.webp";
    expect(malThumbnail(webp)).toBe(webp);
  });

  it("leaves a URL it does not recognise alone", () => {
    const other =
      "https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx1.png";
    expect(malThumbnail(other)).toBe(other);
    expect(malThumbnail("data:image/png;base64,AAAA")).toBe(
      "data:image/png;base64,AAAA",
    );
  });
});
