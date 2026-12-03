import { describe, expect, it } from "vitest";
import {
  PROJECT_FIELDS,
  SETTING_GROUPS,
  itemApplies,
  type SettingItem,
  type SettingsContext,
} from "@/core/board/boardSettings";
import type { ProjectType } from "@/types";

const flatten = (items: SettingItem[]): SettingItem[] =>
  items.flatMap((item) => [item, ...flatten(item.children ?? [])]);

const allItems = SETTING_GROUPS.flatMap((group) => flatten(group.items));

describe("settings schema", () => {
  it("gives every project type the fields its own settings edit", () => {
    allItems.forEach((item) => {
      const targets =
        item.for ?? (Object.keys(PROJECT_FIELDS) as ProjectType[]);
      targets.forEach((type) => {
        expect(PROJECT_FIELDS[type]).toContain(item.control.field);
      });
    });
  });

  it("always shows artwork on a grid", () => {
    const images = allItems.find((item) => item.id === "showImages");
    expect(images?.for).toEqual(["list"]);
    expect(images?.for).not.toContain("ranking");
  });

  it("names the list's gutter a row gap", () => {
    const gap = allItems.find((item) => item.id === "row-gap");
    expect(gap?.label).toBe("Row Gap");
    expect(gap?.for).toEqual(["list"]);
    expect(gap?.control.field).toBe("imageGap");
  });

  it("hides rows from boards they do not apply to", () => {
    const ctx = { projectType: "tierlist" } as SettingsContext;
    const scores = allItems.find((item) => item.id === "showScores")!;
    expect(itemApplies(scores, ctx)).toBe(false);
    expect(
      itemApplies(scores, { projectType: "list" } as SettingsContext),
    ).toBe(true);
  });
});
