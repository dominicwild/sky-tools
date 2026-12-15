import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import {findElements} from "../test/react-harness";
import type {DailyQuestDisplayData} from "../lib/daily-quest-source";
import type {DailyQuest, Quest} from "../lib/quest-types";

const {harness, incrementQuestMock} = await vi.hoisted(async () => {
    const {createReactHookHarness} = await import("../test/react-harness");
    return {
        harness: createReactHookHarness(),
        incrementQuestMock: vi.fn(),
    };
});

vi.mock("react", async () => {
    const actual = await vi.importActual<typeof import("react")>("react");
    return {
        ...actual,
        ...harness.hooks,
    };
});
vi.mock("motion/react", () => ({
    AnimatePresence: ({children}: {children?: unknown}) => children ?? null,
    motion: {
        div: "motion-div",
    },
}));
vi.mock("next/link", () => ({default: "next-link"}));
vi.mock("lucide-react", () => ({CalendarDays: () => null}));
// @ts-expect-error Vitest supports virtual module mocks at runtime.
vi.mock("@/components/QuestSearch", () => ({default: "quest-search"}), {virtual: true});
// @ts-expect-error Vitest supports virtual module mocks at runtime.
vi.mock("@/components/SeasonCountdown", () => ({default: () => null}), {virtual: true});
vi.mock("./VisualGuideDialog", () => ({default: () => null}));
// @ts-expect-error Vitest supports virtual module mocks at runtime.
vi.mock("@/components/VideoGuideDialog", () => ({default: () => null}), {virtual: true});
// @ts-expect-error Vitest supports virtual module mocks at runtime.
vi.mock("@/components/ui/button", () => ({Button: "ui-button"}), {virtual: true});
// @ts-expect-error Vitest supports virtual module mocks at runtime.
vi.mock("@/components/QuestCard", () => ({default: "quest-card"}), {virtual: true});
// @ts-expect-error Vitest supports virtual module mocks at runtime.
vi.mock("@/components/EmptyQuestSlot", () => ({default: () => null}), {virtual: true});
// @ts-expect-error Vitest supports virtual module mocks at runtime.
vi.mock("@/components/QuestLoadingSlot", () => ({default: () => null}), {virtual: true});
// @ts-expect-error Vitest supports virtual module mocks at runtime.
vi.mock("@/components/CandleGuideSection", () => ({default: () => null}), {virtual: true});
// @ts-expect-error Vitest supports virtual module mocks at runtime.
vi.mock("@/data/questData", async () => import("../data/questData"), {virtual: true});
// @ts-expect-error Vitest supports virtual module mocks at runtime.
vi.mock("@/server/redis", () => ({incrementQuest: incrementQuestMock}), {virtual: true});
// @ts-expect-error Vitest supports virtual module mocks at runtime.
vi.mock("@/lib/utils", async () => import("../lib/utils"), {virtual: true});
// @ts-expect-error Vitest supports virtual module mocks at runtime.
vi.mock("@/lib/quest-selection", async () => import("../lib/quest-selection"), {virtual: true});
// @ts-expect-error Vitest supports virtual module mocks at runtime.
vi.mock("@/lib/quest-search", async () => import("../lib/quest-search"), {virtual: true});

import QuestTracker from "./QuestTracker";

function createDailyQuest(id: number, questName: string): DailyQuest {
    return {
        id,
        questName,
        realm: "General",
        type: "General",
        iconUrl: "",
        visualGuideUrl: null,
        videoGuideUrl: null,
        meetUpLine: null,
    };
}

function createMemoryStorage() {
    const store = new Map<string, string>();
    return {
        getItem: vi.fn((key: string) => store.get(key) ?? null),
        setItem: vi.fn((key: string, value: string) => {
            store.set(key, value);
        }),
    };
}

function renderTracker(questDataPromise: Promise<DailyQuestDisplayData>) {
    const tree = harness.render(() => QuestTracker({skyHelperQuestData: questDataPromise}));
    const search = findElements(tree, (el) => el.type === "quest-search")[0];
    const loader = findElements(tree, (el) => typeof el.type === "function" && el.type.name === "SkyHelperQuestDataLoader")[0];

    return {
        tree,
        searchProps: search?.props ?? {},
        onResolve: loader?.props.onResolve as ((data: DailyQuestDisplayData) => void) | undefined,
    };
}

describe("QuestTracker", () => {
    const pendingPromise = new Promise<DailyQuestDisplayData>(() => {});
    const originalLocalStorageDescriptor = Object.getOwnPropertyDescriptor(globalThis, "localStorage");

    beforeEach(() => {
        harness.reset();
        vi.clearAllMocks();
        vi.stubGlobal("document", {
            getElementById: vi.fn(() => null),
        });
    });

    afterEach(() => {
        harness.reset();
        vi.unstubAllGlobals();
        if (originalLocalStorageDescriptor) {
            Object.defineProperty(globalThis, "localStorage", originalLocalStorageDescriptor);
        } else {
            Reflect.deleteProperty(globalThis, "localStorage");
        }
    });

    it("ignores addQuest when 4 quests are already tracked without recording a tick or clearing search", () => {
        const storage = createMemoryStorage();
        vi.stubGlobal("localStorage", storage);

        const initial = renderTracker(pendingPromise);
        initial.onResolve?.({
            quests: [
                createDailyQuest(1, "Quest 1"),
                createDailyQuest(2, "Quest 2"),
                createDailyQuest(3, "Quest 3"),
                createDailyQuest(4, "Quest 4"),
            ],
            candleGuides: [],
        });

        const withFourQuests = renderTracker(pendingPromise);
        (withFourQuests.searchProps.setSearchQuery as (q: string) => void)("Hug a friend");

        const withQuery = renderTracker(pendingPromise);
        const fifthQuest: Quest = createDailyQuest(152, "Hug a friend");
        (withQuery.searchProps.addQuest as (q: Quest) => void)(fifthQuest);

        const afterClick = renderTracker(pendingPromise);
        expect(incrementQuestMock).not.toHaveBeenCalled();
        expect(storage.setItem).not.toHaveBeenCalled();
        expect(afterClick.searchProps.searchQuery).toBe("Hug a friend");
        expect(afterClick.searchProps.selectedQuests).toHaveLength(4);
    });

    it("ignores addQuest when the quest is already selected", () => {
        const storage = createMemoryStorage();
        vi.stubGlobal("localStorage", storage);

        const existingQuest = createDailyQuest(152, "Hug a friend");
        const initial = renderTracker(pendingPromise);
        initial.onResolve?.({quests: [existingQuest], candleGuides: []});

        const withOneQuest = renderTracker(pendingPromise);
        (withOneQuest.searchProps.setSearchQuery as (q: string) => void)("Hug");

        const withQuery = renderTracker(pendingPromise);
        (withQuery.searchProps.addQuest as (q: Quest) => void)(existingQuest);

        const afterClick = renderTracker(pendingPromise);
        expect(incrementQuestMock).not.toHaveBeenCalled();
        expect(storage.setItem).not.toHaveBeenCalled();
        expect(afterClick.searchProps.searchQuery).toBe("Hug");
        expect(afterClick.searchProps.selectedQuests).toHaveLength(1);
    });

    it("adds a quest even when localStorage access throws SecurityError", () => {
        Object.defineProperty(globalThis, "localStorage", {
            configurable: true,
            get() {
                throw new DOMException("The operation is insecure.", "SecurityError");
            },
        });

        const candidate = createDailyQuest(152, "Hug a friend");
        const initial = renderTracker(pendingPromise);
        (initial.searchProps.setSearchQuery as (q: string) => void)("Hug");

        const withQuery = renderTracker(pendingPromise);
        expect(() => (withQuery.searchProps.addQuest as (q: Quest) => void)(candidate)).not.toThrow();

        const afterAdd = renderTracker(pendingPromise);
        expect(afterAdd.searchProps.selectedQuests).toHaveLength(1);
        expect(afterAdd.searchProps.searchQuery).toBe("");
        expect(incrementQuestMock).toHaveBeenCalledTimes(1);
        expect(incrementQuestMock).toHaveBeenCalledWith(152);

        const clearButton = findElements(afterAdd.tree, (el) => el.type === "ui-button")[0];
        (clearButton?.props.onClick as () => void)();

        const afterClear = renderTracker(pendingPromise);
        (afterClear.searchProps.addQuest as (q: Quest) => void)(candidate);

        const afterReadd = renderTracker(pendingPromise);
        expect(afterReadd.searchProps.selectedQuests).toHaveLength(1);
        expect(incrementQuestMock).toHaveBeenCalledTimes(1);
    });

    it("adds a quest and avoids repeated ticks when localStorage.setItem throws QuotaExceededError", () => {
        const storage = {
            getItem: vi.fn(() => null),
            setItem: vi.fn(() => {
                throw new DOMException("Quota exceeded", "QuotaExceededError");
            }),
        };
        vi.stubGlobal("localStorage", storage);

        const candidate = createDailyQuest(152, "Hug a friend");
        const initial = renderTracker(pendingPromise);
        expect(() => (initial.searchProps.addQuest as (q: Quest) => void)(candidate)).not.toThrow();

        const afterFirstAdd = renderTracker(pendingPromise);
        expect(afterFirstAdd.searchProps.selectedQuests).toHaveLength(1);
        expect(incrementQuestMock).toHaveBeenCalledTimes(1);

        // Removing and re-adding in the same session should not increment Redis a second time.
        const clearButton = findElements(afterFirstAdd.tree, (el) => el.type === "ui-button")[0];
        (clearButton?.props.onClick as () => void)();

        const afterClear = renderTracker(pendingPromise);
        (afterClear.searchProps.addQuest as (q: Quest) => void)(candidate);

        const afterSecondAdd = renderTracker(pendingPromise);
        expect(afterSecondAdd.searchProps.selectedQuests).toHaveLength(1);
        expect(incrementQuestMock).toHaveBeenCalledTimes(1);
    });

    it.each(["{corrupted-json", "123", "{}"])(
        "adds a quest cleanly when localStorage contains malformed value %s",
        (storedValue) => {
            const storage = {
                getItem: vi.fn(() => storedValue),
                setItem: vi.fn(),
            };
            vi.stubGlobal("localStorage", storage);

            const candidate = createDailyQuest(152, "Hug a friend");
            const initial = renderTracker(pendingPromise);
            expect(() => (initial.searchProps.addQuest as (q: Quest) => void)(candidate)).not.toThrow();

            const afterAdd = renderTracker(pendingPromise);
            expect(afterAdd.searchProps.selectedQuests).toHaveLength(1);
            expect(storage.setItem).toHaveBeenCalledWith(expect.any(String), JSON.stringify([152]));
            expect(incrementQuestMock).toHaveBeenCalledWith(152);
        },
    );
});
