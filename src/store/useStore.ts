import { create } from "zustand";
import { persist } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";
import { temporal } from "zundo";
import {
  idbStorage,
  coerceRank,
  createDefaultState,
  SCHEMA_VERSION,
  type Workspace,
} from "@/utils/storage";
import { GlobalState, Rank } from "@/types";
import {
  projectImageSources,
  resolveActiveRankId,
  trackImage,
} from "@/utils/storeUtils";
import { createGlobalSlice, GlobalSlice } from "./slices/globalSlice";
import { createRankSlice, RankSlice } from "./slices/rankSlice";
import { createInboxSlice, InboxSlice } from "./slices/inboxSlice";
import { createTransferSlice, TransferSlice } from "./slices/transferSlice";

export interface AppState
  extends GlobalState, GlobalSlice, RankSlice, InboxSlice, TransferSlice {}

const initialDefaultState = createDefaultState();

type HistoryState = Pick<GlobalState, "ranks" | "inbox">;

const sameHistory = (
  past?: Partial<HistoryState>,
  current?: Partial<HistoryState>,
) =>
  !!past &&
  !!current &&
  past.ranks === current.ranks &&
  past.inbox?.collections === current.inbox?.collections;

type HistoryCommit = (past: HistoryState, current: HistoryState) => void;

let commitHistory: HistoryCommit | null = null;
let pendingHistory: { past: HistoryState; current: HistoryState } | null = null;
let flushQueued = false;

/** Batches multi-write gestures into one undo entry. */
export const flushHistory = () => {
  if (!pendingHistory) return;
  const { past, current } = pendingHistory;
  pendingHistory = null;
  commitHistory?.(past, current);
};

/** Drops both the committed and the still-queued history entry. */
export const resetHistory = () => {
  pendingHistory = null;
  useStore.temporal.getState().clear();
};

const queueHistoryFlush = () => {
  if (flushQueued) return;
  flushQueued = true;
  queueMicrotask(() => {
    flushQueued = false;
    flushHistory();
  });
};

export const useStore = create<AppState>()(
  temporal(
    persist(
      immer((set, get, api) => ({
        ...initialDefaultState,
        ...createGlobalSlice(set, get, api),
        ...createRankSlice(set, get, api),
        ...createInboxSlice(set, get, api),
        ...createTransferSlice(set, get, api),
      })),
      {
        name: "ranku-state",
        storage: idbStorage,
        version: SCHEMA_VERSION,
        partialize: (state): Workspace => ({
          version: state.version,
          activeRankId: state.activeRankId,
          ranks: state.ranks,
          inbox: state.inbox,
          theme: state.theme,
          preferences: state.preferences,
          rankHistory: state.rankHistory,
        }),
        onRehydrateStorage: () => () => resetHistory(),
        merge: (persistedState: unknown, currentState: AppState) => {
          const persisted = (persistedState ?? {}) as Partial<AppState>;

          if (persisted.version !== SCHEMA_VERSION) return currentState;

          const ranks: Record<string, Rank> = {};
          Object.entries(persisted.ranks ?? {}).forEach(([id, rank]) => {
            const clean = coerceRank(rank);
            if (clean) ranks[id] = clean;
          });

          const merged = {
            ...currentState,
            ...persisted,
            ranks: Object.keys(ranks).length > 0 ? ranks : currentState.ranks,
          } as AppState;
          merged.activeRankId = resolveActiveRankId(
            merged.ranks,
            merged.activeRankId,
          );
          merged.rankHistory = Array.isArray(merged.rankHistory)
            ? merged.rankHistory.filter((id: string) => !!merged.ranks[id])
            : [];
          merged.isDraggingFromDock = false;
          merged.interactionState = null;
          merged.placement = null;
          merged.duplicateModalConfig = {
            isOpen: false,
            imageSrc: null,
            actionToExecute: null,
          };
          return merged;
        },
      },
    ),
    {
      partialize: (state) => ({
        ranks: state.ranks,
        inbox: state.inbox,
      }),
      equality: sameHistory,
      limit: 25,
      handleSet: (handleSet) => (pastState, _replace, currentState) => {
        const past = pastState as HistoryState;
        const current = currentState as HistoryState;
        commitHistory = (p) => handleSet(p as AppState);
        if (pendingHistory) {
          pendingHistory.current = current;
        } else {
          pendingHistory = { past, current };
        }
        queueHistoryFlush();
      },
    },
  ),
);

/** Every poster on every board */
const boardSources = (): Set<string> => {
  const sources = new Set<string>();
  Object.values(useStore.getState().ranks).forEach((rank) =>
    projectImageSources(rank).forEach((src) => sources.add(src)),
  );
  return sources;
};

const rescueVanished = (before: Set<string>) => {
  const stillOnBoard = boardSources();
  const state = useStore.getState();
  const inLibrary = new Set<string>();
  state.inbox.collections.forEach((collection) =>
    collection.items.forEach((item) => inLibrary.add(item.imageSrc)),
  );
  const orphans = [...before].filter(
    (src) => !stillOnBoard.has(src) && !inLibrary.has(src),
  );
  if (orphans.length === 0) return;

  useStore.setState((draft) => {
    orphans.forEach((src) => trackImage(draft.inbox, src));
  });
};

export const stepHistory = (direction: "undo" | "redo"): boolean => {
  flushHistory();
  const temporal = useStore.temporal.getState();
  const available =
    direction === "undo" ? temporal.pastStates : temporal.futureStates;
  if (!available.length) return false;
  const before = boardSources();
  const viewing = useStore.getState().inbox.activeCollectionId;
  const viewingProject = useStore.getState().activeRankId;

  if (direction === "undo") temporal.undo();
  else temporal.redo();
  rescueVanished(before);

  const state = useStore.getState();
  const nextViewing = state.inbox.collections.some((c) => c.id === viewing)
    ? viewing
    : (state.inbox.collections[0]?.id ?? "");
  const nextProject = state.ranks[viewingProject]
    ? viewingProject
    : resolveActiveRankId(state.ranks, state.activeRankId);
  if (
    nextViewing !== state.inbox.activeCollectionId ||
    nextProject !== state.activeRankId
  ) {
    temporal.pause();
    useStore.setState((draft) => {
      draft.inbox.activeCollectionId = nextViewing;
      draft.activeRankId = nextProject;
    });
    temporal.resume();
  }
  return true;
};

export const forgetCollectionInHistory = (collectionId: string) => {
  flushHistory();
  const temporal = useStore.temporal.getState();
  const scrub = (snapshot: HistoryState): HistoryState =>
    snapshot.inbox
      ? {
          ...snapshot,
          inbox: {
            ...snapshot.inbox,
            collections: snapshot.inbox.collections.filter(
              (collection) => collection.id !== collectionId,
            ),
          },
        }
      : snapshot;
  useStore.temporal.setState({
    pastStates: (temporal.pastStates as HistoryState[]).map(scrub),
    futureStates: (temporal.futureStates as HistoryState[]).map(scrub),
  });
};

export const deleteProjects = (ids: string[], purgeLibrary = false) => {
  useStore.getState().handleDeleteRanks(ids, purgeLibrary);
  resetHistory();
};
