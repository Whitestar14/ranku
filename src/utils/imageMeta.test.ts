import { describe, expect, it } from "vitest";
import {
  carriedMeta,
  localMeta,
  metaFromSearchResult,
} from "./imageMeta";
import type { MediaResult } from "@/core/metadata";

const result = (overrides: Partial<MediaResult> = {}): MediaResult => ({
  id: "anilist:1",
  source: "anilist",
  title: "Cowboy Bebop",
  imageUrl: "https://s4.anilist.co/a.jpg",
  thumbnailUrl: "https://s4.anilist.co/a-small.jpg",
  ...overrides,
});

describe("metaFromSearchResult", () => {
  it("names the catalogue behind each provider id", () => {
    expect(metaFromSearchResult(result())).toEqual({
      provider: "anilist",
      providerId: "anilist:1",
      title: "Cowboy Bebop",
    });
    expect(
      metaFromSearchResult(result({ id: "tenrai:2", source: "tenrai" }))
        .provider,
    ).toBe("myanimelist");
  });

  it("keeps a subtitle only when the provider supplied one", () => {
    expect(metaFromSearchResult(result({ subtitle: "TV · 1998" })).subtitle).toBe(
      "TV · 1998",
    );
    expect("subtitle" in metaFromSearchResult(result())).toBe(false);
  });

  it("does not invent an added date at search time", () => {
    expect(metaFromSearchResult(result()).addedAt).toBeUndefined();
  });
});

describe("carriedMeta", () => {
  it("fills the added date from the library item", () => {
    expect(
      carriedMeta(
        { provider: "anilist", providerId: "anilist:1", title: "Bebop" },
        1700,
      ),
    ).toEqual({
      provider: "anilist",
      providerId: "anilist:1",
      title: "Bebop",
      addedAt: 1700,
    });
  });

  it("prefers the metadata's own date", () => {
    expect(carriedMeta({ addedAt: 400 }, 1700)?.addedAt).toBe(400);
  });

  it("stays undefined when there is nothing to say", () => {
    expect(carriedMeta(undefined)).toBeUndefined();
    expect(carriedMeta(undefined, Number.NaN)).toBeUndefined();
  });

  it("does not mutate the source metadata", () => {
    const meta = { title: "Bebop" };
    const carried = carriedMeta(meta, 1700);
    expect(meta).toEqual({ title: "Bebop" });
    expect(carried).not.toBe(meta);
  });
});

describe("localMeta", () => {
  it("marks app-produced artwork with when it arrived", () => {
    expect(localMeta(900)).toEqual({ provider: "local", addedAt: 900 });
  });
});
