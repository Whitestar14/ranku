import { beforeEach, describe, expect, it, vi } from "vitest";
import { useDockState } from "./dockState";
import { useBoardInteractionState } from "./interactionState";

describe("ephemeral UI stores", () => {
  beforeEach(() => {
    useBoardInteractionState.getState().reset();
    useDockState.setState({
      isExpanded: false,
      activeTab: "stash",
      searchFocusSeq: 0,
    });
  });

  it("clears board selection when placement begins", () => {
    const ui = useBoardInteractionState.getState();
    ui.setInteractionState({ type: "cell", index: 2 });
    ui.setPlacement({
      itemId: "i1",
      collectionId: "c1",
      imageSrc: "https://cdn/a.jpg",
    });

    expect(useBoardInteractionState.getState().interactionState).toBeNull();
    expect(useBoardInteractionState.getState().placement?.itemId).toBe("i1");
  });

  it("opens search, expands dock, and bumps focus sequence without DOM events", () => {
    useDockState.getState().openSearch();
    const state = useDockState.getState();
    expect(state.isExpanded).toBe(true);
    expect(state.activeTab).toBe("search");
    expect(state.searchFocusSeq).toBe(1);
  });

  it("cancels delayed expand when collapsed manually", () => {
    vi.useFakeTimers();
    useDockState.getState().expandDock(320);
    useDockState.getState().setExpanded(false);
    vi.advanceTimersByTime(400);
    expect(useDockState.getState().isExpanded).toBe(false);
    vi.useRealTimers();
  });
});
