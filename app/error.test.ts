import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import {findElements} from "../test/react-harness";

const {harness, routerRefreshMock} = await vi.hoisted(async () => {
    const {createReactHookHarness} = await import("../test/react-harness");
    return {
        harness: createReactHookHarness(),
        routerRefreshMock: vi.fn(),
    };
});

vi.mock("react", async () => {
    const actual = await vi.importActual<typeof import("react")>("react");
    return {
        ...actual,
        ...harness.hooks,
    };
});
vi.mock("next/navigation", () => ({
    useRouter: () => ({
        refresh: routerRefreshMock,
    }),
}));
vi.mock("next/image", () => ({default: "next-image"}));
vi.mock("motion/react", () => ({
    AnimatePresence: ({children}: {children?: unknown}) => children ?? null,
    motion: {
        div: "motion-div",
        h1: "motion-h1",
        p: "motion-p",
        path: "motion-path",
        span: "motion-span",
        button: "motion-button",
    },
}));
// @ts-expect-error Vitest supports virtual module mocks at runtime.
vi.mock("@/components/CloudEffect", () => ({CloudEffect: () => null}), {virtual: true});
// @ts-expect-error Vitest supports virtual module mocks at runtime.
vi.mock("@/components/LoadingDots", () => ({default: () => null}), {virtual: true});

import ErrorPage from "./error";

describe("ErrorPage", () => {
    beforeEach(() => {
        harness.reset();
        vi.clearAllMocks();
        vi.spyOn(console, "error").mockImplementation(() => {});
    });

    afterEach(() => {
        harness.reset();
        vi.restoreAllMocks();
    });

    it("refreshes the server route and resets inside startTransition when Try Again is clicked", () => {
        const callOrder: string[] = [];
        routerRefreshMock.mockImplementation(() => {
            callOrder.push(harness.isInTransition() ? "refresh:in-transition" : "refresh:outside-transition");
        });
        const reset = vi.fn(() => {
            callOrder.push(harness.isInTransition() ? "reset:in-transition" : "reset:outside-transition");
        });

        const tree = harness.render(() => ErrorPage({error: new Error("Server error"), reset}));
        const button = findElements(tree, (el) => el.type === "motion-button" && el.key === "try-again-button")[0];

        expect(typeof button?.props.onClick).toBe("function");
        if (typeof button?.props.onClick === "function") {
            button.props.onClick();
        }

        expect(harness.transitionCount()).toBe(1);
        expect(callOrder).toEqual(["refresh:in-transition", "reset:in-transition"]);
    });
});
