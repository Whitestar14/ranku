import { describe, expect, it } from "vitest";
import {
  encodeRanku,
  decodeRanku,
  isRankuFile,
  rankuFileName,
} from "./rankuFile";

const sample = {
  version: 9,
  activeRankId: "rank-1",
  ranks: {
    "rank-1": {
      id: "rank-1",
      title: "My Ranking",
      cells: Array.from({ length: 9 }, (_, i) => ({
        id: `cell-${i}`,
        imageSrc: "data:image/jpeg;base64," + "A".repeat(4000) + i,
      })),
    },
  },
};

describe("ranku file", () => {
  it("round-trips through the compressed container", async () => {
    const blob = await encodeRanku(sample);
    const bytes = await blob.arrayBuffer();
    expect(isRankuFile(bytes)).toBe(true);
    expect(await decodeRanku(bytes)).toEqual(sample);
  });

  it("compresses repeated poster payloads", async () => {
    const raw = new TextEncoder().encode(JSON.stringify(sample)).length;
    const blob = await encodeRanku(sample);
    expect(blob.size).toBeLessThan(raw);
  });

  it("reads a plain JSON backup", async () => {
    const bytes = new TextEncoder().encode(JSON.stringify(sample)).buffer;
    expect(await decodeRanku(bytes)).toEqual(sample);
  });

  it("refuses a file it cannot read", async () => {
    await expect(
      decodeRanku(new Uint8Array([1, 2, 3]).buffer),
    ).rejects.toThrow();
  });

  it("names the download after its date", () => {
    expect(rankuFileName(new Date("2026-03-04T10:00:00Z"))).toBe(
      "ranku-backup-2026-03-04.ranku",
    );
  });
});
