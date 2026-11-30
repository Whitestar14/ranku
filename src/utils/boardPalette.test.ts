import { describe, expect, it } from "vitest";
import { boardPalette } from "./boardPalette";
import { autoBoardBackground } from "@/theme/palettes";

describe("boardPalette", () => {
  it("follows the appearance for an auto sheet", () => {
    const dark = boardPalette({ kind: "auto" }, { isDark: true });
    expect(dark.sheet).toBe(autoBoardBackground(true));
    expect(dark.ink["--board-ink"]).toBe("#ffffff");

    const light = boardPalette({ kind: "auto" }, { isDark: false });
    expect(light.sheet).toBe("#ffffff");
    expect(light.ink["--board-ink"]).toBe("#000000");
  });

  it("takes its ink from the paint", () => {
    const onDark = boardPalette({ kind: "color", color: "#101010" }, {});
    expect(onDark.sheet).toBe("#101010");
    expect(onDark.ink["--board-ink"]).toBe("#ffffff");

    const onLight = boardPalette({ kind: "color", color: "#fafafa" }, {});
    expect(onLight.ink["--board-ink"]).toBe("#000000");
  });

  it("paints nothing when see-through, and borrows the app's tokens", () => {
    const palette = boardPalette({ kind: "transparent" }, { isDark: true });
    expect(palette.sheet).toBeNull();
    expect(palette.image).toBeNull();
    expect(palette.ink["--board-layer"]).toBe("var(--color-surface)");
  });

  it("frames a picture and writes on it in white", () => {
    const palette = boardPalette(
      { kind: "image", src: "a.jpg", crop: { zoom: 1.5, x: 20, y: 80 } },
      { isDark: true },
    );

    expect(palette.sheet).toBeNull();
    expect(palette.image).toEqual({ src: "a.jpg", x: 20, y: 80, zoom: 1.5 });
    expect(palette.ink["--board-ink"]).toBe("#ffffff");
  });
});
