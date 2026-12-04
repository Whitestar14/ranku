import { describe, expect, it, vi } from "vitest";

/* The node test environment has no IndexedDB, and a workspace is split across
   keys: an in-memory map stands in for both halves of the save. */
const memory = vi.hoisted(() => new Map<string, unknown>());

vi.mock("idb-keyval", () => ({
  /* Ranku opens its own store; the mock treats every store as the one map. */
  createStore: () => ({}),
  entries: async () => [],
  get: async (key: string) => memory.get(key),
  set: async (key: string, value: unknown) => {
    memory.set(key, value);
  },
  del: async (key: string) => {
    memory.delete(key);
  },
  keys: async () => [...memory.keys()],
}));

/* Must match the store's persist name, so the seed lands where hydration looks. */
const SAVE_KEY = "ranku-state";
const rankKey = (id: string) => `${SAVE_KEY}:rank:${id}`;

/** Writes the same shape `writeState` does: a manifest plus one key per board. */
const seedWorkspace = async (): Promise<string[]> => {
  const { SCHEMA_VERSION, createBlankRank, createDefaultState } =
    await import("@/utils/storage");
  const first = { ...createBlankRank("ranking"), title: "First" };
  const second = { ...createBlankRank("list"), title: "Second" };
  const defaults = createDefaultState();

  memory.set(
    SAVE_KEY,
    JSON.stringify({
      version: SCHEMA_VERSION,
      state: {
        version: SCHEMA_VERSION,
        activeRankId: first.id,
        inbox: defaults.inbox,
        theme: defaults.theme,
        preferences: defaults.preferences,
        rankIds: [first.id, second.id],
      },
    }),
  );
  memory.set(rankKey(first.id), JSON.stringify(first));
  memory.set(rankKey(second.id), JSON.stringify(second));
  return [first.id, second.id];
};

describe("useStore rehydration", () => {
  it("records no history for a load, so one undo keeps every project", async () => {
    const { useStore, stepHistory, flushHistory } = await import("./useStore");

    /* The module hydrates on import; wait for that first, empty load. */
    await new Promise<void>((resolve) => {
      if (useStore.persist.hasHydrated()) return resolve();
      const unsubscribe = useStore.persist.onFinishHydration(() => {
        unsubscribe();
        resolve();
      });
    });

    const ids = await seedWorkspace();
    await useStore.persist.rehydrate();

    /* Reading a save is not an edit: there is nothing to undo afterwards. */
    expect(Object.keys(useStore.getState().ranks).sort()).toEqual(
      [...ids].sort(),
    );
    expect(useStore.temporal.getState().pastStates).toHaveLength(0);

    /* One real edit is one undo step. */
    useStore.getState().handleUpdateCell(0, { textLabel: "Edited" });
    flushHistory();
    expect(useStore.temporal.getState().pastStates).toHaveLength(1);

    /* Undoing that edit rewinds the board it touched — never the workspace the
       load brought in. */
    expect(stepHistory("undo")).toBe(true);
    expect(Object.keys(useStore.getState().ranks).sort()).toEqual(
      [...ids].sort(),
    );
  });
});
