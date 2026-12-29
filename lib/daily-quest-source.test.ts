import {describe, expect, it} from "vitest";
import {
    addMissingQuestMatches,
    classifyAttachmentUrl,
    createSkyHelperQuestMatchResponse,
    createThatSkyDailyGuidesQuestMatchResponse,
    isMissingDailyQuests,
    isSkyHelperQuestMatchResponseCurrent,
    normalizeQuestTitle,
    parseThatSkyDailyGuidesHtml,
    parseUserQuestCounts,
    resolveDailyQuestDisplayData,
    resolveDailyQuests,
    validateSkyHelperQuestResponse,
    type SkyHelperQuestMatchResponse,
    type ThatSkyDailyGuidesResponse,
    type SkyHelperQuestResponse,
} from "./daily-quest-source";
import type {Quest} from "./quest-types";

const imageUrl = "https://cdn.discordapp.com/attachments/1/2/Image.jpeg?ex=123&is=456";
const videoUrl = "https://cdn.discordapp.com/attachments/1/2/Guide.mp4?ex=123&is=456";

const localQuests: Quest[] = [
    createLocalQuest(10, "Fallback low", "Hidden Forest"),
    createLocalQuest(11, "Fallback high", "Hidden Forest"),
    createLocalQuest(12, "Fallback middle", "Hidden Forest"),
    createLocalQuest(132, "Catch the light in the Vault of Knowledge", "Vault of Knowledge"),
    createLocalQuest(159, "Forge a candle", "General", "https://youtu.be/local-forge"),
    createLocalQuest(160, "Light 20 candles", "General"),
    createLocalQuest(222, "Catch the 3 lights in the big Treehouse", "Hidden Forest"),
    createLocalQuest(230, "Use expressions with players", "General"),
    createLocalQuest(168, "Hold the hand of a friend", "General"),
    createLocalQuest(39, "Recharge your light from a light bloom", "Hidden Forest"),
    createLocalQuest(231, "Call to 5 different players", "General"),
    createLocalQuest(267, "Seek out Apologetic Lumberjack", "Hidden Forest"),
];

const questTitleAliases = new Map([
    [
        "catch the light quest vault of knowledge",
        "catch the light in the vault of knowledge",
    ],
    [
        "social quest guide hold a friend s hand",
        "hold the hand of a friend",
    ],
    [
        "recharge from a light bloom",
        "recharge your light from a light bloom",
    ],
    [
        "catch the wandering lights in the treehouse",
        "catch the 3 lights in the big treehouse",
    ],
    [
        "meet up with hide n seek pioneer in boneyard seek out apologetic lumberjack",
        "seek out apologetic lumberjack",
    ],
]);

describe("daily quest source", () => {
    it("parses valid user quest counts and reports rejected fields", () => {
        const result = parseUserQuestCounts({
            "10": "5",
            "999": "1",
            invalid: "1",
            "011": "1",
            "11": "0",
            "12": "-1",
            "132": "1.5",
            "159": "01",
        }, new Set([10, 11, 12, 132, 159]));

        expect(result.counts).toEqual(new Map([[10, 5]]));
        expect(result.rejectedFields).toEqual(["11", "12", "132", "159", "999", "invalid", "011"]);
    });

    it("parses a representative SkyHelper response", () => {
        const parsedResponse = validateSkyHelperQuestResponse(createRepresentativeResponse());

        expect(parsedResponse?.quests).toHaveLength(5);
        expect(parsedResponse?.sourceDate).toBe("2026-05-17T00:00:00.000-07:00");
        expect(parsedResponse?.quests[2]).toMatchObject({
            title: "Help Cackling Cannoneer or Star Collector find treasure in Starlight Desert - video guide",
            images: [{url: videoUrl, by: "@sky"}],
        });
    });

    it("accepts a candle attachment without attribution", () => {
        const parsedResponse = validateSkyHelperQuestResponse({
            quests: [{
                title: "Forge a Candle",
                date: "2026-09-28T08:00:00+01:00",
                images: [{url: imageUrl, by: "@Ceverine"}],
            }],
            rotating_candles: {
                title: "Rotating Treasure Candle Locations - Golden Wasteland",
                date: "2026-09-28T08:00:00+01:00",
                images: [{url: imageUrl}],
            },
        });

        expect(parsedResponse?.rotatingCandles?.images).toEqual([{url: imageUrl}]);
    });

    it("uses the latest quest row date when last_updated is stale", () => {
        const parsedResponse = validateSkyHelperQuestResponse({
            last_updated: "2026-07-14T08:00:00+01:00",
            quests: [
                {
                    title: "Call to 5 different players",
                    date: "2026-07-15T08:00:00+01:00",
                    images: [],
                },
            ],
        });

        expect(parsedResponse?.sourceDate).toBe("2026-07-15T08:00:00+01:00");
    });

    it("matches, merges media, keeps external quests, and infers the unmatched realm", () => {
        const parsedResponse = validateSkyHelperQuestResponse(createRepresentativeResponse());
        expect(parsedResponse).not.toBeNull();

        const questMatches = createQuestMatchResponse(parsedResponse);
        const quests = resolveDailyQuests(questMatches, localQuests, new Map());

        expect(quests).toHaveLength(4);
        expect(quests.map((quest) => quest.questName)).toEqual([
            "Call to 5 different players",
            "Catch the light in the Vault of Knowledge",
            "Help Cackling Cannoneer or Star Collector find treasure in Starlight Desert",
            "Forge a candle",
        ]);

        expect(quests[1]?.id).toBe(132);
        expect(quests[2]).toMatchObject({
            type: "SkyHelper Quest",
            realm: "Vault of Knowledge (?)",
            visualGuideUrl: imageUrl,
            videoGuideUrl: videoUrl,
        });
        expect(quests[3]).toMatchObject({
            id: 159,
            visualGuideUrl: "local-image.webp",
            videoGuideUrl: "https://youtu.be/local-forge",
        });
    });

    it("detects Discord image and video attachments before query strings", () => {
        expect(classifyAttachmentUrl(imageUrl)).toBe("image");
        expect(classifyAttachmentUrl(videoUrl)).toBe("video");
    });

    it("discards cached Discord links after expiry and picks the next usable photo", () => {
        const expired = "https://cdn.discordapp.com/attachments/1/2/old.png?ex=65000000";
        const fresh = "https://cdn.discordapp.com/attachments/1/2/new.png?ex=ffffffff";
        const date = "2026-12-25T08:00:00Z";
        const images = [{url: expired}, {url: fresh}];
        const response = validateSkyHelperQuestResponse({
            quests: [{title: "Forge a Candle", date, images}],
            seasonal_candles: {title: "Seasonal Candle Locations", date, images},
        });
        if (!response) throw new Error("Expected a valid feed");

        const matches = createSkyHelperQuestMatchResponse(response, () => 159);
        expect(matches.quests[0].visualGuideUrl).toBe(fresh);
        expect(matches.candleGuides[0].visualGuideUrl).toBe(fresh);
        expect(isSkyHelperQuestMatchResponseCurrent(matches, localQuests)).toBe(true);
        matches.candleGuides[0].visualGuideUrl = expired;
        expect(isSkyHelperQuestMatchResponseCurrent(matches, localQuests)).toBe(false);
    });

    it("parses candle guide groups without adding them to daily quests", () => {
        const displayData = resolveCandleDisplayData({
            ...createRepresentativeResponse(),
            seasonal_candles: {
                title: "Seasonal Candle Location - Hidden Forest - Rotation 1",
                date: "2026-05-17T00:00:00.000-07:00",
                images: [{url: imageUrl, by: "@AL"}],
            },
            rotating_candles: {
                title: "Rotating Treasure Candle Locations - Rotation 20 | Valley Of Triumph",
                date: "2026-05-17T00:00:00.000-07:00",
                images: [{url: videoUrl, by: "Clement"}],
            },
        });
        expect(displayData.quests).toHaveLength(4);
        expect(displayData.candleGuides).toEqual([
            {
                kind: "seasonal-candles",
                title: "Seasonal Candle Location - Hidden Forest - Rotation 1",
                realm: "Hidden Forest",
                visualGuideUrl: imageUrl,
                videoGuideUrl: null,
            },
            {
                kind: "candle-cakes",
                title: "Rotating Treasure Candle Locations - Rotation 20 | Valley Of Triumph",
                realm: "Valley of Triumph",
                visualGuideUrl: null,
                videoGuideUrl: videoUrl,
            },
        ]);
    });

    it("uses current candle guide quest rows before stale candle guide groups", () => {
        const displayData = resolveCandleDisplayData({
            quests: [
                {
                    title: "Forge a Candle",
                    date: "2026-06-25T00:00:00.000-07:00",
                    images: [],
                },
                {
                    title: "Double Treasure Candle Locations - Vault of Knowledge",
                    date: "2026-06-25T00:00:00.000-07:00",
                    images: [{url: imageUrl, by: "Clement"}],
                },
            ],
            rotating_candles: {
                title: "Rotating Treasure Candle Locations - Rotation 20 | Valley Of Triumph",
                date: "2026-06-18T07:00:00.000Z",
                images: [{url: videoUrl, by: "Clement"}],
            },
        });
        expect(displayData.quests.map((quest) => quest.questName)).toEqual(["Forge a candle"]);
        expect(displayData.candleGuides).toEqual([
            {
                kind: "candle-cakes",
                title: "Double Treasure Candle Locations - Vault of Knowledge",
                realm: "Vault of Knowledge",
                visualGuideUrl: imageUrl,
                videoGuideUrl: null,
            },
        ]);
    });

    it("ignores placeholder candle guide titles", () => {
        const displayData = resolveCandleDisplayData({
            quests: [
                {
                    title: "Forge a Candle",
                    date: "2026-06-23T00:00:00.000-07:00",
                    images: [],
                },
            ],
            seasonal_candles: {
                title: "[Quest Title Error]: Unknown",
                date: "2026-06-23T00:00:00.000-07:00",
                images: [{url: imageUrl, by: "@AL"}],
            },
            rotating_candles: createCandleGroup(
                "Rotating Treasure Candle Locations - Rotation 20 | Valley Of Triumph",
                "2026-06-23T00:00:00.000-07:00",
            ),
        });
        expect(displayData.candleGuides).toEqual([
            createExpectedCandleCakeGuide("Rotating Treasure Candle Locations - Rotation 20 | Valley Of Triumph", "Valley of Triumph"),
        ]);
    });

    it.each([
        ["generic daily guide rows", "Daily Quest Guide -", "2026-05-31T00:00:00.000-07:00", "Clement"],
        ["SkyHelper title error rows", "[Quest Title Error]: Unknown", "2026-06-18T00:00:00.000-07:00", "@Ceverine"],
        ["candle guide rows", "Double Treasure Candle Locations - Golden Wasteland", "2026-06-19T00:00:00.000-07:00", "Clement"],
    ])("ignores %s", (_caseName, ignoredTitle, date, author) => {
        const parsedResponse = validateSkyHelperQuestResponse({
            quests: [
                {
                    title: ignoredTitle,
                    date,
                    images: [{url: imageUrl, by: author}],
                },
                {
                    title: "Forge a Candle",
                    date,
                    images: [],
                },
            ],
        });
        expect(parsedResponse).not.toBeNull();

        const questMatches = createQuestMatchResponse(parsedResponse);

        expect(questMatches?.quests).toEqual([
            {
                localQuestId: 159,
                title: null,
                meetUpLine: null,
                visualGuideUrl: null,
                videoGuideUrl: null,
            },
        ]);
    });

    it.each([
        ["a quest", "Light 20 candles", [160]],
        ["a title error", "[Quest Title Error]: Unknown", []],
        ["a candle guide", "Double Treasure Candle Locations - Golden Wasteland", []],
    ])("leaves out yesterday's quests when only %s is dated today", (_caseName, todayTitle, expectedQuestIds) => {
        const yesterday = "2026-12-20T08:00:00.000Z";
        const parsedResponse = validateSkyHelperQuestResponse({
            quests: [
                {title: "Forge a Candle", date: yesterday, images: []},
                {title: "Use expressions with players", date: yesterday, images: []},
                {title: "Call to 5 different players", date: yesterday, images: []},
                {title: "Recharge from a light bloom", date: yesterday, images: []},
                {title: todayTitle, date: "2026-12-21T08:00:00.000Z", images: []},
            ],
        });

        const questMatches = requireQuestMatches(createQuestMatchResponse(parsedResponse));

        expect(questMatches.quests.map((quest) => quest.localQuestId)).toEqual(expectedQuestIds);
    });

    it("keeps quests from any time in the current Sky day, which starts at midnight Pacific time", () => {
        const parsedResponse = validateSkyHelperQuestResponse({
            quests: [
                {title: "Forge a Candle", date: "2026-12-21T07:59:59.000Z", images: []},
                {title: "Light 20 candles", date: "2026-12-21T08:00:00.000Z", images: []},
                {title: "Call to 5 different players", date: "2026-12-22T07:59:59.000Z", images: []},
            ],
        });

        const questMatches = requireQuestMatches(createQuestMatchResponse(parsedResponse));

        expect(questMatches.quests.map((quest) => quest.localQuestId)).toEqual([160, 231]);
    });

    it("shows today's candles when yesterday's quests are still in the feed", () => {
        const today = "2026-12-25T08:00:00Z";
        const response = validateSkyHelperQuestResponse({
            quests: [{title: "Forge a Candle", date: "2026-12-24T08:00:00Z", images: []}],
            rotating_candles: createCandleGroup("Treasure Candle Locations - Hidden Forest", today),
        });
        if (!response) throw new Error("Expected a valid feed");

        const matches = createSkyHelperQuestMatchResponse(response, () => 159);
        expect(response.sourceDate).toBe(today);
        expect(matches.quests).toEqual([]);
        expect(matches.candleGuides.map(guide => guide.kind)).toEqual(["candle-cakes"]);
    });

    it("ignores stale optional candle guide groups", () => {
        const displayData = resolveCandleDisplayData({
            last_updated: "2026-07-04T00:00:00.000-07:00",
            quests: [
                {
                    title: "Forge a Candle",
                    date: "2026-07-04T00:00:00.000-07:00",
                    images: [],
                },
            ],
            seasonal_candles: {
                title: "Double Seasonal Candle Location - Daylight Prairie",
                date: "2026-07-02T00:00:00.000-07:00",
                images: [{url: imageUrl, by: "@AL"}],
            },
            rotating_candles: createCandleGroup(
                "Rotating Treasure Candle Locations - Rotation 1 | Golden Wasteland",
                "2026-07-04T00:00:00.000-07:00",
            ),
        });
        expect(displayData.candleGuides).toEqual([
            createExpectedCandleCakeGuide("Rotating Treasure Candle Locations - Rotation 1 | Golden Wasteland", "Golden Wasteland"),
        ]);
    });

    it("keeps the day's meet-up line the game shows before the spirit hands over the quest", () => {
        const parsedResponse = validateSkyHelperQuestResponse({
            quests: [
                {
                    title: "Meet up with Hide'n'Seek Pioneer in Boneyard - Seek out Apologetic Lumberjack",
                    date: "2026-12-10T00:00:00.000-08:00",
                    images: [],
                },
                {
                    title: "Forge a Candle",
                    date: "2026-12-10T00:00:00.000-08:00",
                    images: [],
                },
            ],
        });

        const quests = resolveDailyQuests(createQuestMatchResponse(parsedResponse), localQuests, new Map([[10, 1]]));

        expect(quests.map((quest) => [quest.meetUpLine, quest.questName])).toEqual([
            ["Meet up with Hide'n'Seek Pioneer in Boneyard", "Seek out Apologetic Lumberjack"],
            [null, "Forge a candle"],
            [null, "Fallback low"],
        ]);
    });

    it("matches social quest guide wording through aliases", () => {
        const parsedResponse = validateSkyHelperQuestResponse({
            quests: [
                {
                    title: "Social Quest Guide - Hold a Friend’s Hand",
                    date: "2026-06-24T00:00:00.000-07:00",
                    images: [{url: imageUrl, by: "@asphyn_"}],
                },
            ],
        });
        expect(parsedResponse).not.toBeNull();

        const questMatches = createQuestMatchResponse(parsedResponse);

        expect(questMatches?.quests).toEqual([
            {
                localQuestId: 168,
                title: null,
                meetUpLine: null,
                visualGuideUrl: imageUrl,
                videoGuideUrl: null,
            },
        ]);
    });

    it("rejects cached match responses that reference removed local quest ids", () => {
        const parsedResponse = validateSkyHelperQuestResponse({
            quests: [
                {
                    title: "Forge a Candle",
                    date: "2026-05-31T00:00:00.000-07:00",
                    images: [],
                },
            ],
        });
        expect(parsedResponse).not.toBeNull();

        const questMatches = createQuestMatchResponse(parsedResponse);
        if (!questMatches) {
            throw new Error("Expected quest matches");
        }

        expect(isSkyHelperQuestMatchResponseCurrent(questMatches, localQuests)).toBe(true);
        expect(isSkyHelperQuestMatchResponseCurrent({
            ...questMatches,
            quests: [
                {
                    localQuestId: 243,
                    title: null,
                    meetUpLine: null,
                    visualGuideUrl: null,
                    videoGuideUrl: null,
                },
            ],
        }, localQuests)).toBe(false);
    });

    it("keeps a partial SkyHelper response partial", () => {
        const parsedResponse = validateSkyHelperQuestResponse({
            quests: [
                {
                    title: "Forge a Candle",
                    date: "2026-05-17T00:00:00.000-07:00",
                    images: [],
                },
            ],
        });
        expect(parsedResponse).not.toBeNull();

        const quests = resolveDailyQuests(createQuestMatchResponse(parsedResponse), localQuests, new Map());

        expect(quests.map((quest) => quest.id)).toEqual([159]);
    });

    it("shows user-ticked quests by count when source data is unavailable", () => {
        const displayData = resolveDailyQuestDisplayData(null, localQuests, new Map([[10, 1], [11, 3], [12, 2]]));

        expect(displayData.quests.map((quest) => quest.id)).toEqual([11, 12, 10]);
        expect(displayData.candleGuides).toEqual([]);
    });

    it("shows no quests or candle guides without source data or user ticks", () => {
        expect(resolveDailyQuestDisplayData(null, localQuests, new Map())).toEqual({quests: [], candleGuides: []});
    });

    it("keeps source quests first and fills free slots with distinct user-ticked quests", () => {
        const source: SkyHelperQuestMatchResponse = {
            quests: [159, 160, 132].map((localQuestId) => ({
                localQuestId, title: null, meetUpLine: null, visualGuideUrl: null, videoGuideUrl: null,
            })),
            candleGuides: [],
        };
        const counts = new Map([[10, 50], [11, 100], [159, 200], [12, 75]]);

        expect(resolveDailyQuests(source, localQuests, counts).map((quest) => quest.id)).toEqual([159, 160, 132, 11]);
    });

    it("never displaces a full source list with higher-count user ticks", () => {
        const source: SkyHelperQuestMatchResponse = {
            quests: [159, 160, 132, 222].map((localQuestId) => ({
                localQuestId, title: null, meetUpLine: null, visualGuideUrl: null, videoGuideUrl: null,
            })),
            candleGuides: [],
        };

        expect(resolveDailyQuests(source, localQuests, new Map([[11, 500]])).map((quest) => quest.id))
            .toEqual([159, 160, 132, 222]);
    });

    it("limits user-ticked quests to four without source data", () => {
        const counts = new Map([[10, 1], [11, 5], [12, 3], [159, 4], [160, 2]]);

        expect(resolveDailyQuests(null, localQuests, counts).map((quest) => quest.id)).toEqual([11, 159, 12, 160]);
    });

    it("parses thatskyapplication daily guide HTML", () => {
        const parsedResponse = parseThatSkyDailyGuidesHtml(`
            <main>
                <h1>Wednesday, 8 July 2026</h1>
                <h2>Quests</h2>
                <p>1.Light 20 candles</p>
                <p>2.Catch the wandering lights in the Treehouse</p>
                <p>3.Recharge from a light bloom</p>
                <p>4.Use expressions with players</p>
                <h2>Treasure candles</h2>
            </main>
        `);

        expect(parsedResponse).toEqual({
            sourceDate: "2026-07-08T12:00:00.000-07:00",
            quests: [
                "Light 20 candles",
                "Catch the wandering lights in the Treehouse",
                "Recharge from a light bloom",
                "Use expressions with players",
            ],
        });
    });

    it("parses thatskyapplication daily guide Markdown", () => {
        const parsedResponse = parseThatSkyDailyGuidesHtml(`
            # Wednesday, 8 July 2026

            ## Quests

            1.Light 20 candles
            2.Catch the wandering lights in the Treehouse
            3.Recharge from a light bloom
            4.Use expressions with players

            ## Treasure candles
        `);

        expect(parsedResponse?.quests).toEqual([
            "Light 20 candles",
            "Catch the wandering lights in the Treehouse",
            "Recharge from a light bloom",
            "Use expressions with players",
        ]);
    });

    it("rejects Cloudflare challenge pages from thatskyapplication", () => {
        expect(parseThatSkyDailyGuidesHtml("<title>Just a moment...</title>")).toBeNull();
    });

    it("matches thatskyapplication daily guides to local quest data", () => {
        const questMatches = createThatSkyQuestMatchResponse({
            sourceDate: "2026-07-08T12:00:00.000-07:00",
            quests: [
                "Light 20 candles",
                "Catch the wandering lights in the Treehouse",
                "Recharge from a light bloom",
                "Use expressions with players",
            ],
        });

        const quests = resolveDailyQuests(questMatches, localQuests, new Map());

        expect(quests.map((quest) => quest.questName)).toEqual([
            "Light 20 candles",
            "Catch the 3 lights in the big Treehouse",
            "Recharge your light from a light bloom",
            "Use expressions with players",
        ]);
        expect(quests.map((quest) => quest.visualGuideUrl)).toEqual([
            "local-image.webp",
            "local-image.webp",
            "local-image.webp",
            "local-image.webp",
        ]);
    });

    it("fills quests SkyHelper could not title from thatskyapplication, keeping SkyHelper first", () => {
        const skyHelperResponse = validateSkyHelperQuestResponse({
            quests: [
                {title: "Forge a Candle", date: "2026-07-08T00:00:00.000-07:00", images: [{url: imageUrl}]},
                {title: "Recharge from a light bloom", date: "2026-07-08T00:00:00.000-07:00", images: []},
                {title: "[Quest Title Error]: Unknown", date: "2026-07-08T00:00:00.000-07:00", images: [{url: imageUrl}]},
            ],
        });
        const skyHelperMatches = requireQuestMatches(createQuestMatchResponse(skyHelperResponse));
        const thatSkyMatches = requireQuestMatches(createThatSkyQuestMatchResponse({
            sourceDate: "2026-07-08T12:00:00.000-07:00",
            quests: [
                "Forge a candle",
                "Recharge from a light bloom",
                "Catch the wandering lights in the Treehouse",
            ],
        }));

        expect(isMissingDailyQuests(skyHelperMatches)).toBe(true);

        const quests = resolveDailyQuests(addMissingQuestMatches(skyHelperMatches, thatSkyMatches), localQuests, new Map());

        expect(quests.map((quest) => quest.id)).toEqual([159, 39, 222]);
    });

    it("never adds more than four quests from thatskyapplication", () => {
        const skyHelperResponse = validateSkyHelperQuestResponse({
            quests: [
                {title: "Light 20 candles", date: "2026-07-08T00:00:00.000-07:00", images: []},
                {title: "Use expressions with players", date: "2026-07-08T00:00:00.000-07:00", images: []},
                {title: "Call to 5 different players", date: "2026-07-08T00:00:00.000-07:00", images: []},
            ],
        });
        const thatSkyMatches = requireQuestMatches(createThatSkyQuestMatchResponse({
            sourceDate: "2026-07-08T12:00:00.000-07:00",
            quests: ["Forge a candle", "Recharge from a light bloom"],
        }));

        const questMatches = addMissingQuestMatches(
            requireQuestMatches(createQuestMatchResponse(skyHelperResponse)),
            thatSkyMatches,
        );

        expect(questMatches.quests.map((quest) => quest.localQuestId)).toEqual([160, 230, 231, 159]);
        expect(isMissingDailyQuests(questMatches)).toBe(false);
    });

    it("does not create external quests from unmatched thatskyapplication titles", () => {
        const questMatches = createThatSkyQuestMatchResponse({
            sourceDate: "2026-07-08T12:00:00.000-07:00",
            quests: [
                "Light 20 candles",
                "Secondary source wording not in local data",
            ],
        });

        const quests = resolveDailyQuests(questMatches, localQuests, new Map());

        expect(quests.map((quest) => quest.questName)).toEqual(["Light 20 candles"]);
    });

    it("combines paired guides even for a quest that has no local title yet", () => {
        const date = "2026-12-15T08:00:00.000Z";
        const result = createSkyHelperQuestMatchResponse({
            sourceDate: date, seasonalCandles: null, rotatingCandles: null,
            quests: [
                {title: "New task", date, images: [{url: imageUrl}]},
                {title: "New task (Video Guide)", date, images: [{url: videoUrl}]},
            ],
        }, () => null);

        expect(result.quests).toEqual([
            {title: "New task", localQuestId: null, visualGuideUrl: imageUrl, videoGuideUrl: videoUrl},
        ]);
    });

    it("merges media and deduplicates SkyHelper rows that resolve to the same local quest", () => {
        const skyHelperResponse = validateSkyHelperQuestResponse({
            last_updated: "2026-12-15T08:00:00.000Z",
            quests: [
                {
                    title: "Map of the Treasure Reef (Surface)",
                    date: "2026-12-15T08:00:00.000Z",
                    images: [{url: imageUrl}],
                },
                {
                    title: "Meet up with Anxious Angler in Golden Wasteland - Catch a fish (video guide)",
                    date: "2026-12-15T08:00:00.000Z",
                    images: [{url: videoUrl}],
                },
                {
                    title: "Forge a Candle",
                    date: "2026-12-15T08:00:00.000Z",
                    images: [],
                },
                {
                    title: "Light 20 candles",
                    date: "2026-12-15T08:00:00.000Z",
                    images: [],
                },
            ],
        });

        if (!skyHelperResponse) {
            throw new Error("Expected a valid SkyHelper response");
        }
        const questMatches = createSkyHelperQuestMatchResponse(skyHelperResponse, (title) => {
            const normalized = normalizeQuestTitle(title);
            if (
                normalized === "map of the treasure reef surface"
                || normalized === "meet up with anxious angler in golden wasteland catch a fish"
            ) {
                return 230;
            }
            if (normalized === "forge a candle") {
                return 159;
            }
            if (normalized === "light 20 candles") {
                return 160;
            }
            return null;
        });

        expect(questMatches.quests).toHaveLength(3);
        expect(questMatches.quests[0]).toEqual({
            localQuestId: 230,
            title: null,
            meetUpLine: "Meet up with Anxious Angler in Golden Wasteland",
            visualGuideUrl: imageUrl,
            videoGuideUrl: videoUrl,
        });
        expect(isMissingDailyQuests(questMatches)).toBe(true);

        const thatSkyMatches = requireQuestMatches(createThatSkyQuestMatchResponse({
            sourceDate: "2026-12-15T12:00:00.000-07:00",
            quests: ["Forge a candle", "Light 20 candles", "Call to 5 different players"],
        }));
        const completed = addMissingQuestMatches(questMatches, thatSkyMatches);
        const resolved = resolveDailyQuests(completed, localQuests, new Map());

        expect(resolved.map((quest) => quest.id)).toEqual([230, 159, 160, 231]);
    });

    it("deduplicates thatskyapplication rows that resolve to the same local quest", () => {
        const thatSkyMatches = createThatSkyDailyGuidesQuestMatchResponse(
            {
                sourceDate: "2026-12-15T12:00:00.000-07:00",
                quests: ["Forge a candle", "Forge a Candle", "Light 20 candles"],
            },
            (title) => {
                const normalized = normalizeQuestTitle(title);
                if (normalized === "forge a candle") {
                    return 159;
                }
                if (normalized === "light 20 candles") {
                    return 160;
                }
                return null;
            },
        );

        expect(thatSkyMatches.quests.map((quest) => quest.localQuestId)).toEqual([159, 160]);
    });
});

function createRepresentativeResponse() {
    return {
        last_updated: "2026-05-17T00:00:00.000-07:00",
        quests: [
            {
                title: "Call to 5 different players",
                date: "2026-05-17T00:00:00.000-07:00",
                images: [{url: imageUrl, by: "@Ceverine", source: "https://discord.com/source"}],
            },
            {
                title: "Catch The Light Quest - Vault of Knowledge",
                date: "2026-05-17T00:00:00.000-07:00",
                images: [{url: imageUrl, by: "Clement", source: "https://discord.com/source"}],
            },
            {
                title: "Help Cackling Cannoneer or Star Collector find treasure in Starlight Desert - video guide",
                date: "2026-05-17T00:00:00.000-07:00",
                images: [{url: videoUrl, by: "@sky"}],
            },
            {
                title: "Help Cackling Cannoneer or Star Collector find treasure in Starlight Desert",
                date: "2026-05-17T00:00:00.000-07:00",
                images: [{url: imageUrl, by: "@AL", source: "https://discord.com/source"}],
            },
            {
                title: "Forge a Candle",
                date: "2026-05-17T00:00:00.000-07:00",
                images: [{url: imageUrl, by: "@Ceverine", source: "https://discord.com/source"}],
            },
        ],
    };
}

function createQuestMatchResponse(response: SkyHelperQuestResponse | null) {
    if (!response) {
        return null;
    }

    const localQuestsByTitle = new Map(
        localQuests.map((quest) => [normalizeQuestTitle(quest.questName), quest.id ?? null]),
    );

    return createSkyHelperQuestMatchResponse(response, (title) => {
        const normalizedTitle = normalizeQuestTitle(title);
        const aliasTitle = questTitleAliases.get(normalizedTitle);

        return localQuestsByTitle.get(aliasTitle ?? normalizedTitle) ?? null;
    });
}

function requireQuestMatches(response: SkyHelperQuestMatchResponse | null) {
    if (!response) {
        throw new Error("Expected a quest match response");
    }

    return response;
}

function createThatSkyQuestMatchResponse(response: ThatSkyDailyGuidesResponse | null) {
    if (!response) {
        return null;
    }

    const localQuestsByTitle = new Map(
        localQuests.map((quest) => [normalizeQuestTitle(quest.questName), quest.id ?? null]),
    );

    return createThatSkyDailyGuidesQuestMatchResponse(response, (title) => {
        const normalizedTitle = normalizeQuestTitle(title);
        const aliasTitle = questTitleAliases.get(normalizedTitle);

        return localQuestsByTitle.get(aliasTitle ?? normalizedTitle) ?? null;
    });
}

function resolveCandleDisplayData(response: object) {
    const parsedResponse = validateSkyHelperQuestResponse(response);
    expect(parsedResponse).not.toBeNull();
    return resolveDailyQuestDisplayData(createQuestMatchResponse(parsedResponse), localQuests, new Map());
}

function createCandleGroup(title: string, date: string) {
    return {
        title,
        date,
        images: [{url: imageUrl, by: "Clement"}],
    };
}

function createExpectedCandleCakeGuide(title: string, realm: string) {
    return {
        kind: "candle-cakes",
        title,
        realm,
        visualGuideUrl: imageUrl,
        videoGuideUrl: null,
    };
}

function createLocalQuest(id: number, questName: string, realm: string, videoGuideUrl: string | null = null): Quest {
    return {
        id,
        type: realm === "General" ? "General Quest" : "Realm Quest",
        realm,
        questName,
        iconUrl: "icon.webp",
        visualGuideUrl: "local-image.webp",
        videoGuideUrl,
    };
}
