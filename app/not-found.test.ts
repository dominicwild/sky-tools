import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import {findElements} from "../test/react-harness";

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
vi.mock("next/image", () => ({default: "next-image"}));
vi.mock("next/link", () => ({default: "next-link"}));
vi.mock("motion/react", () => ({
    AnimatePresence: ({children}: {children?: unknown}) => children ?? null,
    motion: {
        div: "motion-div",
        h1: "motion-h1",
        h2: "motion-h2",
        p: "motion-p",
        circle: "motion-circle",
        span: "motion-span",
        button: "motion-button",
    },
}));

import NotFoundPage from "./not-found";

describe("NotFoundPage", () => {
    beforeEach(() => {
        harness.reset();
        vi.useFakeTimers();
    });

    afterEach(() => {
        harness.reset();
        vi.useRealTimers();
        vi.unstubAllGlobals();
    });

    it("cancels the home redirect timer if the page unmounts before 2 seconds", () => {
        const locationStub = {href: "/about"};
        vi.stubGlobal("window", {location: locationStub});

        const initialTree = harness.render(() => NotFoundPage());
        const button = findElements(initialTree, (el) => el.type === "motion-button" && el.key === "home-portal")[0];

        expect(typeof button?.props.onClick).toBe("function");
        if (typeof button?.props.onClick === "function") {
            button.props.onClick();
        }

        // Re-render to flush the effect that schedules the redirect, then unmount as on route change.
        harness.render(() => NotFoundPage());
        harness.unmount();

        vi.advanceTimersByTime(2500);
        expect(locationStub.href).toBe("/about");
    });

    it("redirects to / after 2 seconds if the user stays on the 404 page", () => {
        const locationStub = {href: "/missing-page"};
        vi.stubGlobal("window", {location: locationStub});

        const initialTree = harness.render(() => NotFoundPage());
        const button = findElements(initialTree, (el) => el.type === "motion-button" && el.key === "home-portal")[0];
        if (typeof button?.props.onClick === "function") {
            button.props.onClick();
        }

        harness.render(() => NotFoundPage());
        vi.advanceTimersByTime(2000);
        expect(locationStub.href).toBe("/");
    });
});
