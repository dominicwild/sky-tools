import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import {findElements} from "../test/react-harness";
import type {Quest} from "../lib/quest-types";

const {harness} = await vi.hoisted(async () => {
    const {createReactHookHarness} = await import("../test/react-harness");
    return {harness: createReactHookHarness()};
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
vi.mock("lucide-react", () => ({
    Search: () => null,
    X: () => null,
}));
// @ts-expect-error Vitest supports virtual module mocks at runtime.
vi.mock("@/components/ui/button", () => ({Button: "ui-button"}), {virtual: true});
// @ts-expect-error Vitest supports virtual module mocks at runtime.
vi.mock("@/components/ui/input", () => ({Input: "ui-input"}), {virtual: true});
// @ts-expect-error Vitest supports virtual module mocks at runtime.
vi.mock("@/components/ui/card", () => ({Card: "ui-card", CardContent: "ui-card-content"}), {virtual: true});
// @ts-expect-error Vitest supports virtual module mocks at runtime.
vi.mock("@/data/questData", async () => import("../data/questData"), {virtual: true});
// @ts-expect-error Vitest supports virtual module mocks at runtime.
vi.mock("@/util/helper", async () => import("../util/helper"), {virtual: true});
// @ts-expect-error Vitest supports virtual module mocks at runtime.
vi.mock("@/lib/quest-selection", async () => import("../lib/quest-selection"), {virtual: true});
// @ts-expect-error Vitest supports virtual module mocks at runtime.
vi.mock("@/lib/quest-search", async () => import("../lib/quest-search"), {virtual: true});
// @ts-expect-error Vitest supports virtual module mocks at runtime.
vi.mock("@/lib/utils", async () => import("../lib/utils"), {virtual: true});

import QuestSearch from "./QuestSearch";

function createQuest(id: number, questName: string): Quest {
    return {
        id,
        questName,
        realm: "General",
        type: "General",
        iconUrl: "",
        visualGuideUrl: null,
        videoGuideUrl: null,
    };
}

function renderFocusedSearch(props: {
    filteredQuests: Quest[];
    selectedQuests: Quest[];
    addQuest: (quest: Quest) => void;
}) {
    const baseProps = {
        searchQuery: "Hug",
        setSearchQuery: vi.fn(),
        filteredQuests: props.filteredQuests,
        addQuest: props.addQuest,
        selectedQuests: props.selectedQuests,
    };

    const initialTree = harness.render(() => QuestSearch(baseProps));
    const input = findElements(initialTree, (el) => el.type === "ui-input")[0];
    if (typeof input?.props.onFocus !== "function") {
        throw new Error("Expected QuestSearch input to have an onFocus handler");
    }
    input.props.onFocus();

    return harness.render(() => QuestSearch(baseProps));
}

describe("QuestSearch", () => {
    beforeEach(() => {
        harness.reset();
        vi.stubGlobal("document", {
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            getElementById: vi.fn(),
        });
    });

    afterEach(() => {
        harness.reset();
        vi.unstubAllGlobals();
    });

    it("does not attach a row pointer handler when 4 quests are already selected", () => {
        const addQuest = vi.fn();
        const candidate = createQuest(152, "Hug a friend");
        const fourSelected = [
            createQuest(1, "Quest 1"),
            createQuest(2, "Quest 2"),
            createQuest(3, "Quest 3"),
            createQuest(4, "Quest 4"),
        ];

        const tree = renderFocusedSearch({
            filteredQuests: [candidate],
            selectedQuests: fourSelected,
            addQuest,
        });

        const rows = findElements(tree, (el) => el.type === "motion-div" && el.key === "152");
        const buttons = findElements(tree, (el) => el.type === "ui-button");

        expect(rows).toHaveLength(1);
        expect(rows[0]?.props.onPointerDown).toBeUndefined();
        expect(String(rows[0]?.props.className)).not.toContain("cursor-pointer");
        expect(buttons[0]?.props.disabled).toBe(true);
    });

    it("disables row and button interactions for an already-selected quest", () => {
        const addQuest = vi.fn();
        const selected = createQuest(152, "Hug a friend");

        const tree = renderFocusedSearch({
            filteredQuests: [selected],
            selectedQuests: [selected],
            addQuest,
        });

        const rows = findElements(tree, (el) => el.type === "motion-div" && el.key === "152");
        const buttons = findElements(tree, (el) => el.type === "ui-button");

        expect(rows).toHaveLength(1);
        expect(rows[0]?.props.onPointerDown).toBeUndefined();
        expect(String(rows[0]?.props.className)).not.toContain("cursor-pointer");
        expect(buttons[0]?.props.disabled).toBe(true);
        expect(buttons[0]?.props.children).toBe("Added");
    });

    it("stops pointer event propagation when clicking an enabled Add button", () => {
        const addQuest = vi.fn();
        const candidate = createQuest(152, "Hug a friend");

        const tree = renderFocusedSearch({
            filteredQuests: [candidate],
            selectedQuests: [],
            addQuest,
        });

        const rows = findElements(tree, (el) => el.type === "motion-div" && el.key === "152");
        expect(String(rows[0]?.props.className)).toContain("cursor-pointer");
        const button = findElements(tree, (el) => el.type === "ui-button")[0];
        const onPointerDown = button?.props.onPointerDown;
        expect(typeof onPointerDown).toBe("function");

        const preventDefault = vi.fn();
        const stopPropagation = vi.fn();
        if (typeof onPointerDown === "function") {
            onPointerDown({preventDefault, stopPropagation});
        }

        expect(preventDefault).toHaveBeenCalledTimes(1);
        expect(stopPropagation).toHaveBeenCalledTimes(1);
        expect(addQuest).toHaveBeenCalledTimes(1);
        expect(addQuest).toHaveBeenCalledWith(candidate);
    });
});
