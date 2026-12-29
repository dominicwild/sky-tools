import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import {getSkyDate} from "../lib/utils";

const redisMocks = vi.hoisted(() => ({
    get: vi.fn(),
    set: vi.fn(),
    hgetall: vi.fn(),
    eval: vi.fn(),
}));

// @ts-expect-error Vitest supports virtual module mocks at runtime.
vi.mock("server-only", () => ({}), {virtual: true});
vi.mock("next/cache", () => ({unstable_noStore: vi.fn()}));
vi.mock("ioredis", () => ({
    default: class MockRedis {
        get = redisMocks.get;
        set = redisMocks.set;
        hgetall = redisMocks.hgetall;
        eval = redisMocks.eval;
    },
}));
// @ts-expect-error Vitest supports virtual module mocks at runtime.
vi.mock("@/lib/utils", async () => import("../lib/utils"), {virtual: true});
// @ts-expect-error Vitest supports virtual module mocks at runtime.
vi.mock("@/data/questData", async () => import("../data/questData"), {virtual: true});
// @ts-expect-error Vitest supports virtual module mocks at runtime.
vi.mock("@/lib/daily-quest-source", async () => import("../lib/daily-quest-source"), {virtual: true});
// @ts-expect-error Vitest supports virtual module mocks at runtime.
vi.mock("@/server/quest-title-matching", async () => import("./quest-title-matching"), {virtual: true});

import {getSkyHelperQuestDisplayData, incrementQuest} from "./redis";

function getTodayIso(): string {
    const [year, month, day] = getSkyDate().split("-").map(Number);
    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}T12:00:00.000-07:00`;
}

function createThatSkyMarkdown(quests = ["Forge a candle", "Light 20 candles", "Bow at a player", "Wave to a friend"]): string {
    const [year, month, day] = getSkyDate().split("-").map(Number);
    const utcDate = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
    const weekday = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][utcDate.getUTCDay()];
    const monthName = [
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December",
    ][month - 1];

    return `
# ${weekday}, ${day} ${monthName} ${year}

## Quests

${quests.map((quest, index) => `${index + 1}. ${quest}`).join("\n")}

## Treasure candles
`;
}

function createValidSkyHelperPayload() {
    const todayIso = getTodayIso();
    return {
        last_updated: todayIso,
        quests: [
            {title: "Meet up with Hide'n'Seek Pioneer in Boneyard - Seek out Apologetic Lumberjack", date: todayIso, images: []},
            {title: "Forge a Candle", date: todayIso, images: []},
            {title: "Light 20 candles", date: todayIso, images: []},
            {title: "Bow at a player", date: todayIso, images: []},
        ],
        seasonal_candles: {
            title: "Seasonal Candle Location - Hidden Forest - Rotation 1",
            date: todayIso,
            images: [{url: "https://cdn.discordapp.com/attachments/1/2/sc.png"}],
        },
    };
}

describe("incrementQuest", () => {
    afterEach(() => vi.unstubAllEnvs());

    it("acknowledges a tick only when the daily count accepts it", async () => {
        vi.stubEnv("NODE_ENV", "production");
        const day = getSkyDate();
        const submission = crypto.randomUUID();
        redisMocks.eval.mockResolvedValueOnce(0).mockResolvedValueOnce(1);

        await expect(incrementQuest(40, day, submission)).resolves.toBe(false);
        await expect(incrementQuest(40, day, submission)).resolves.toBe(true);
    });
});

describe("getSkyHelperQuestDisplayData", () => {
    const originalFetch = globalThis.fetch;

    beforeEach(() => {
        vi.clearAllMocks();
        vi.spyOn(console, "error").mockImplementation(() => {});
        redisMocks.get.mockResolvedValue(null);
        redisMocks.hgetall.mockResolvedValue({});
        redisMocks.set.mockResolvedValue("OK");
    });

    afterEach(() => {
        vi.useRealTimers();
        globalThis.fetch = originalFetch;
        vi.restoreAllMocks();
    });

    it.each([
        ["2026-03-09T06:59:59Z", "2026-03-09T07:00:00Z", "2026-3-9"],
        ["2026-11-02T07:59:59Z", "2026-11-02T08:00:00Z", "2026-11-2"],
    ])("uses the new day's quests and ticks when a request crosses reset at %s", async (before, after, key) => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date(before));
        globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
            vi.setSystemTime(new Date(after));
            return String(input).includes("api.skyhelper.xyz")
                ? Response.json(createValidSkyHelperPayload())
                : new Response(null, {status: 404});
        });

        const result = await getSkyHelperQuestDisplayData();

        expect(result.quests).toHaveLength(4);
        expect(redisMocks.hgetall).toHaveBeenLastCalledWith(key);
    });

    it("keeps both hiding quests, merges paired guides and fills only the missing slots", async () => {
        const date = getTodayIso();
        const hunter = "Meet up with Hide'n'Seek Pioneer in Hidden Forest - Seek out Dismayed Hunter";
        const miner = "Meet up with Hide'n'Seek Pioneer in Elevated Clearing - Seek out Tearful Light Miner";
        const skyHelper = {quests: [
            {title: hunter, date, images: [{url: "https://example.com/hunter.jpg"}]},
            {title: hunter + " (Video Guide)", date, images: [{url: "https://example.com/hunter.mp4"}]},
            {title: miner + " - Video Guide", date, images: []},
        ]};
        const backup = createThatSkyMarkdown(["Seek out Dismayed Hunter", "Light 20 candles"]);
        globalThis.fetch = async url => String(url).includes("skyhelper")
            ? Response.json(skyHelper) : new Response(backup);
        redisMocks.hgetall.mockResolvedValue({268: "2", 159: "1"});

        const result = await getSkyHelperQuestDisplayData();

        expect(result.quests.map(quest => quest.id)).toEqual([269, 268, 160, 159]);
        expect(result.quests[0]?.meetUpLine).toBe("Meet up with Hide'n'Seek Pioneer in Hidden Forest");
    });

    it("returns user ticks if SkyHelper stalls and the backup stalls while sending its body", async () => {
        const timeout = AbortSignal.timeout;
        vi.spyOn(AbortSignal, "timeout").mockImplementation(ms => timeout(Math.min(ms, 10)));
        redisMocks.hgetall.mockResolvedValue({159: "1"});
        globalThis.fetch = async (url, options) => {
            const stalled = new Promise<never>((_, reject) => {
                options?.signal?.addEventListener("abort", () => reject(options.signal?.reason));
            });
            if (String(url).includes("skyhelper")) return stalled;
            const response = new Response();
            response.text = () => stalled;
            return response;
        };

        const result = await getSkyHelperQuestDisplayData();

        expect(result.quests.map(quest => quest.id)).toEqual([159]);
        expect(console.error).toHaveBeenCalledTimes(2);
    });

    it("falls back to live SkyHelper data when Redis reads fail", async () => {
        redisMocks.get.mockRejectedValueOnce(new Error("ECONNREFUSED"));
        redisMocks.hgetall.mockRejectedValueOnce(new Error("ECONNREFUSED"));

        const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
            if (String(input).includes("api.skyhelper.xyz")) {
                return new Response(JSON.stringify(createValidSkyHelperPayload()), {status: 200});
            }
            return new Response("Not Found", {status: 404});
        });
        globalThis.fetch = fetchMock as typeof fetch;

        const result = await getSkyHelperQuestDisplayData();

        expect(result.quests).toHaveLength(4);
        expect(result.candleGuides).toHaveLength(1);
        expect(result.quests[0]?.meetUpLine).toContain("Hide'n'Seek Pioneer");
        expect(console.error).toHaveBeenCalledTimes(2);
    });

    it("returns live SkyHelper quests and candle guides when Redis cache write fails", async () => {
        redisMocks.set.mockRejectedValueOnce(new Error("READONLY You can't write against a read only replica."));

        const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
            if (String(input).includes("api.skyhelper.xyz")) {
                return new Response(JSON.stringify(createValidSkyHelperPayload()), {status: 200});
            }
            return new Response("Not Found", {status: 404});
        });
        globalThis.fetch = fetchMock as typeof fetch;

        const result = await getSkyHelperQuestDisplayData();

        expect(result.quests).toHaveLength(4);
        expect(result.candleGuides).toHaveLength(1);
        expect(result.quests[0]?.meetUpLine).toContain("Hide'n'Seek Pioneer");
        expect(fetchMock).toHaveBeenCalledTimes(1);
        expect(console.error).toHaveBeenCalledTimes(1);
    });

    it("falls back to thatskyapplication when SkyHelper returns a non-2xx HTTP status", async () => {
        const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
            if (String(input).includes("api.skyhelper.xyz")) {
                return new Response("Service Unavailable", {status: 503});
            }
            return new Response(createThatSkyMarkdown(), {status: 200});
        });
        globalThis.fetch = fetchMock as typeof fetch;

        const result = await getSkyHelperQuestDisplayData();

        expect(result.quests).toHaveLength(4);
        expect(fetchMock.mock.calls.some(([url]) => String(url).includes("thatskyapplication"))).toBe(true);
    });

    it("fills today's slots from thatskyapplication when SkyHelper still lists yesterday's quests", async () => {
        const todayIso = getTodayIso();
        const yesterdayIso = new Date(new Date(todayIso).getTime() - 24 * 60 * 60 * 1000).toISOString();
        const mixedDatePayload = {
            quests: [
                {title: "Meet up with Hide'n'Seek Pioneer in Boneyard - Seek out Apologetic Lumberjack", date: yesterdayIso, images: []},
                {title: "Call to 5 different players", date: yesterdayIso, images: []},
                {title: "Hold the hand of a friend", date: yesterdayIso, images: []},
                {title: "Light 20 candles", date: todayIso, images: []},
            ],
        };
        globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => (
            String(input).includes("api.skyhelper.xyz")
                ? new Response(JSON.stringify(mixedDatePayload), {status: 200})
                : new Response(createThatSkyMarkdown(), {status: 200})
        )) as typeof fetch;

        const result = await getSkyHelperQuestDisplayData();

        expect(result.quests.map((quest) => quest.questName)).toEqual([
            "Light 20 candles",
            "Forge a candle",
            "Bow at a player",
            "Wave to a friend",
        ]);
    });

    it("falls back to thatskyapplication when SkyHelper returns a malformed 200 body", async () => {
        const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
            if (String(input).includes("api.skyhelper.xyz")) {
                return new Response("<html><body>502 Bad Gateway</body></html>", {status: 200});
            }
            return new Response(createThatSkyMarkdown(), {status: 200});
        });
        globalThis.fetch = fetchMock as typeof fetch;

        const result = await getSkyHelperQuestDisplayData();

        expect(result.quests).toHaveLength(4);
        expect(fetchMock.mock.calls.some(([url]) => String(url).includes("thatskyapplication"))).toBe(true);
    });
});
