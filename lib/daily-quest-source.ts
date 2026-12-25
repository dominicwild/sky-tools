import type {DailyQuest, Quest} from "./quest-types";
import {getSkyDateKeyFromIsoDate} from "./utils";

const QUEST_LIMIT = 4;

const IMAGE_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".gif", ".webp", ".avif"]);
const VIDEO_EXTENSIONS = new Set([".mp4", ".webm", ".mov"]);
const NON_REAL_REALMS = new Set(["General", "Seasonal/Event"]);
const CANDLE_GUIDE_REALMS = [
    "Isle of Dawn",
    "Daylight Prairie",
    "Hidden Forest",
    "Valley of Triumph",
    "Golden Wasteland",
    "Vault of Knowledge",
];

export type SkyHelperMedia = {
    url: string
    by?: string
    source?: string
}

export type SkyHelperQuest = {
    title: string
    date: string
    images: SkyHelperMedia[]
}

export type SkyHelperGuideGroup = SkyHelperQuest

export type SkyHelperQuestResponse = {
    sourceDate: string
    quests: SkyHelperQuest[]
    seasonalCandles: SkyHelperGuideGroup | null
    rotatingCandles: SkyHelperGuideGroup | null
}

type MergedSkyHelperQuest = {
    title: string
    visualGuideUrl: string | null
    videoGuideUrl: string | null
}

type MatchedSkyHelperQuest = {
    localQuestId: number
    title: null
    meetUpLine: string | null
    visualGuideUrl: string | null
    videoGuideUrl: string | null
}

type ExternalSkyHelperQuest = {
    localQuestId: null
    title: string
    visualGuideUrl: string | null
    videoGuideUrl: string | null
}

export type SkyHelperQuestMatch = MatchedSkyHelperQuest | ExternalSkyHelperQuest

export type SkyHelperQuestMatchResponse = {
    quests: SkyHelperQuestMatch[]
    candleGuides: CandleGuide[]
}

export type ThatSkyDailyGuidesResponse = {
    sourceDate: string
    quests: string[]
}

export type CandleGuideKind = "seasonal-candles" | "candle-cakes"

export type CandleGuide = {
    kind: CandleGuideKind
    title: string
    realm: string | null
    visualGuideUrl: string | null
    videoGuideUrl: string | null
}

export type DailyQuestDisplayData = {
    quests: DailyQuest[]
    candleGuides: CandleGuide[]
}

export function normalizeQuestTitle(title: string) {
    return title
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s]/gu, " ")
        .replace(/\s+/g, " ")
        .trim();
}

export function validateSkyHelperQuestResponse(value: unknown): SkyHelperQuestResponse | null {
    if (!isRecord(value)) {
        return null;
    }

    const questRecords = getQuestRecords(value);

    if (!questRecords) {
        return null;
    }

    const quests = parseGuideGroups(questRecords);

    if (!quests) {
        return null;
    }

    const sourceDate = getSkyHelperSourceDate(value, quests);
    if (!sourceDate) {
        return null;
    }

    const seasonalCandles = parseOptionalGuideGroup(value.seasonal_candles);
    const rotatingCandles = parseOptionalGuideGroup(value.rotating_candles);

    if (seasonalCandles === undefined || rotatingCandles === undefined) {
        return null;
    }

    return {sourceDate, quests, seasonalCandles, rotatingCandles};
}

export function validateSkyHelperQuestMatchResponse(value: unknown): SkyHelperQuestMatchResponse | null {
    if (!isRecord(value)) {
        return null;
    }

    const questRecords = getQuestRecords(value);

    if (!questRecords) {
        return null;
    }

    const quests: SkyHelperQuestMatch[] = [];

    for (const quest of questRecords) {
        const visualGuideUrl = quest.visualGuideUrl;
        const videoGuideUrl = quest.videoGuideUrl;

        if (!isStringOrNull(visualGuideUrl) || !isStringOrNull(videoGuideUrl)) {
            return null;
        }

        const meetUpLine = quest.meetUpLine;

        if (
            typeof quest.localQuestId === "number"
            && Number.isInteger(quest.localQuestId)
            && quest.title === null
            && isStringOrNull(meetUpLine)
        ) {
            quests.push({
                localQuestId: quest.localQuestId,
                title: null,
                meetUpLine,
                visualGuideUrl,
                videoGuideUrl,
            });
            continue;
        }

        if (quest.localQuestId === null && typeof quest.title === "string") {
            quests.push({
                localQuestId: null,
                title: quest.title,
                visualGuideUrl,
                videoGuideUrl,
            });
            continue;
        }

        return null;
    }

    const candleGuidesValue = value.candleGuides;
    const candleGuides = parseCandleGuides(candleGuidesValue);

    if (!candleGuides) {
        return null;
    }

    return {quests, candleGuides};
}

export function parseThatSkyDailyGuidesHtml(html: string): ThatSkyDailyGuidesResponse | null {
    if (isCloudflareChallengePage(html)) {
        return null;
    }

    const lines = getHtmlTextLines(html);
    const sourceDate = getThatSkyDailyGuidesSourceDate(lines);
    const quests = getThatSkyDailyGuideQuests(lines);

    if (!sourceDate || quests.length === 0) {
        return null;
    }

    return {sourceDate, quests};
}

export function isSkyHelperQuestMatchResponseCurrent(
    response: SkyHelperQuestMatchResponse,
    localQuests: Quest[],
) {
    const localQuestIds = new Set(
        localQuests
            .map((quest) => quest.id)
            .filter((id): id is number => typeof id === "number"),
    );

    return response.quests.every(quest => quest.localQuestId === null || localQuestIds.has(quest.localQuestId))
        && [...response.quests, ...response.candleGuides].every(guide =>
            !isExpiredAttachment(guide.visualGuideUrl) && !isExpiredAttachment(guide.videoGuideUrl)
        );
}

function isExpiredAttachment(value: string | null) {
    if (!value || !URL.canParse(value)) return false;

    const url = new URL(value);
    if (url.hostname !== "cdn.discordapp.com" && url.hostname !== "media.discordapp.net") return false;

    // Discord signs attachment URLs with a hexadecimal Unix expiry time in seconds.
    const expiry = url.searchParams.get("ex");
    return expiry !== null && /^[0-9a-f]{8}$/i.test(expiry) && Number.parseInt(expiry, 16) * 1000 <= Date.now();
}

export function classifyAttachmentUrl(url: string): "image" | "video" | "unknown" {
    const pathname = getUrlPathname(url).toLowerCase();
    const extension = pathname.match(/\.[a-z0-9]+$/)?.[0];

    if (!extension) {
        return "unknown";
    }

    if (IMAGE_EXTENSIONS.has(extension)) {
        return "image";
    }

    if (VIDEO_EXTENSIONS.has(extension)) {
        return "video";
    }

    return "unknown";
}

export function createSkyHelperQuestMatchResponse(
    skyHelperResponse: SkyHelperQuestResponse,
    getLocalQuestId: (title: string) => number | null,
): SkyHelperQuestMatchResponse {
    const quests: SkyHelperQuestMatch[] = [];
    const matchedByLocalQuestId = new Map<number, MatchedSkyHelperQuest>();

    for (const quest of mergeSkyHelperQuestMedia(skyHelperResponse.quests, skyHelperResponse.sourceDate)) {
        const localQuestId = getLocalQuestId(quest.title);

        if (localQuestId === null) {
            quests.push({
                ...quest,
                localQuestId,
            });
            continue;
        }

        const meetUpLine = getMeetUpLine(quest.title);
        const existingQuest = matchedByLocalQuestId.get(localQuestId);

        if (existingQuest) {
            existingQuest.meetUpLine = existingQuest.meetUpLine ?? meetUpLine;
            existingQuest.visualGuideUrl = existingQuest.visualGuideUrl ?? quest.visualGuideUrl;
            existingQuest.videoGuideUrl = existingQuest.videoGuideUrl ?? quest.videoGuideUrl;
            continue;
        }

        const matchedQuest: MatchedSkyHelperQuest = {
            localQuestId,
            title: null,
            meetUpLine,
            visualGuideUrl: quest.visualGuideUrl,
            videoGuideUrl: quest.videoGuideUrl,
        };
        matchedByLocalQuestId.set(localQuestId, matchedQuest);
        quests.push(matchedQuest);
    }

    return {
        quests,
        candleGuides: createCandleGuides(skyHelperResponse),
    };
}

export function createThatSkyDailyGuidesQuestMatchResponse(
    response: ThatSkyDailyGuidesResponse,
    getLocalQuestId: (title: string) => number | null,
): SkyHelperQuestMatchResponse {
    const seenLocalQuestIds = new Set<number>();

    return {
        quests: response.quests.flatMap((title) => {
            const localQuestId = getLocalQuestId(title);

            if (localQuestId === null || seenLocalQuestIds.has(localQuestId)) {
                return [];
            }

            seenLocalQuestIds.add(localQuestId);

            return {
                localQuestId,
                title: null,
                meetUpLine: null,
                visualGuideUrl: null,
                videoGuideUrl: null,
            };
        }),
        candleGuides: [],
    };
}

export function isMissingDailyQuests(response: SkyHelperQuestMatchResponse) {
    return response.quests.length < QUEST_LIMIT;
}

export function addMissingQuestMatches(
    response: SkyHelperQuestMatchResponse,
    backupResponse: SkyHelperQuestMatchResponse,
): SkyHelperQuestMatchResponse {
    const knownQuestIds = new Set(response.quests.map((quest) => quest.localQuestId));
    const missingQuests = backupResponse.quests.filter((quest) => (
        quest.localQuestId !== null && !knownQuestIds.has(quest.localQuestId)
    ));

    return {
        ...response,
        quests: [...response.quests, ...missingQuests].slice(0, QUEST_LIMIT),
    };
}

export function parseUserQuestCounts(rawCounts: Record<string, string>, validQuestIds: ReadonlySet<number>) {
    const counts = new Map<number, number>();
    const rejectedFields: string[] = [];

    for (const [field, value] of Object.entries(rawCounts)) {
        const questId = Number(field);
        const count = Number(value);
        if (String(questId) === field && validQuestIds.has(questId) && /^[1-9]\d*$/.test(value) && Number.isSafeInteger(count)) {
            counts.set(questId, count);
        } else {
            rejectedFields.push(field);
        }
    }

    return {counts, rejectedFields};
}

// Owner decision, do not remove: docs/decisions/0001-user-ticked-daily-quests.md
export function resolveDailyQuests(
    skyHelperResponse: SkyHelperQuestMatchResponse | null,
    localQuests: Quest[],
    userQuestCounts: Map<number, number>,
) {
    const sourceQuests = skyHelperResponse ? getSkyHelperDisplayQuests(skyHelperResponse, localQuests) : [];
    const selectedQuestIds = new Set(sourceQuests.map((quest) => quest.id));
    const userQuests = [...userQuestCounts]
        .sort(([, countA], [, countB]) => countB - countA)
        .filter(([questId]) => !selectedQuestIds.has(questId))
        .flatMap(([questId]) => localQuests.filter((quest) => quest.id === questId))
        .map((quest) => ({...quest, meetUpLine: null}));

    return [...sourceQuests, ...userQuests].slice(0, QUEST_LIMIT);
}

export function resolveDailyQuestDisplayData(
    skyHelperResponse: SkyHelperQuestMatchResponse | null,
    localQuests: Quest[],
    userQuestCounts: Map<number, number>,
): DailyQuestDisplayData {
    return {
        quests: resolveDailyQuests(skyHelperResponse, localQuests, userQuestCounts),
        candleGuides: skyHelperResponse?.candleGuides ?? [],
    };
}

function getSkyHelperDisplayQuests(response: SkyHelperQuestMatchResponse, localQuests: Quest[]): DailyQuest[] {
    const localQuestsById = new Map(
        localQuests
            .filter((quest): quest is Quest & { id: number } => quest.id !== undefined)
            .map((quest) => [quest.id, quest]),
    );

    const displayQuests = response.quests
        .map((apiQuest): DailyQuest | null => {
            if (apiQuest.localQuestId === null) {
                return createExternalQuest(apiQuest);
            }

            const matchedQuest = localQuestsById.get(apiQuest.localQuestId);

            if (!matchedQuest) {
                return null;
            }

            return {
                ...matchedQuest,
                meetUpLine: apiQuest.meetUpLine,
                visualGuideUrl: matchedQuest.visualGuideUrl ?? apiQuest.visualGuideUrl,
                videoGuideUrl: matchedQuest.videoGuideUrl ?? apiQuest.videoGuideUrl,
            };
        })
        .filter((quest): quest is DailyQuest => quest !== null);

    const inferredRealm = getSingleMatchedRealm(displayQuests);

    return displayQuests.map((quest) => {
        if (quest.realm !== "Unknown (?)") {
            return quest;
        }

        return {
            ...quest,
            realm: inferredRealm ? `${inferredRealm} (?)` : quest.realm,
        };
    });
}

function mergeSkyHelperQuestMedia(apiQuests: SkyHelperQuest[], sourceDate: string) {
    const mergedQuests = new Map<string, MergedSkyHelperQuest>();

    for (const quest of apiQuests) {
        const title = removeVideoGuideSuffix(quest.title);
        if (
            !isCurrentGuideGroup(quest, sourceDate)
            || isGenericDailyQuestGuideTitle(title)
            || isSkyHelperTitleError(title)
            || isSkyHelperCandleGuideTitle(title)
        ) {
            continue;
        }

        const normalizedTitle = normalizeQuestTitle(title);
        const existingQuest = mergedQuests.get(normalizedTitle) ?? {
            title,
            visualGuideUrl: null,
            videoGuideUrl: null,
        };

        for (const image of quest.images) {
            const mediaType = classifyAttachmentUrl(image.url);

            if (mediaType === "image" && existingQuest.visualGuideUrl === null) {
                existingQuest.visualGuideUrl = image.url;
            }

            if (mediaType === "video" && existingQuest.videoGuideUrl === null) {
                existingQuest.videoGuideUrl = image.url;
            }
        }

        mergedQuests.set(normalizedTitle, existingQuest);
    }

    return [...mergedQuests.values()];
}

function createCandleGuides(response: SkyHelperQuestResponse): CandleGuide[] {
    const questRowCandleGuides = createCandleGuidesFromQuestRows(response.quests, response.sourceDate);

    return [
        questRowCandleGuides.get("seasonal-candles") ?? createCandleGuide("seasonal-candles", response.seasonalCandles, response.sourceDate),
        questRowCandleGuides.get("candle-cakes") ?? createCandleGuide("candle-cakes", response.rotatingCandles, response.sourceDate),
    ].filter((guide): guide is CandleGuide => guide !== null);
}

function createCandleGuidesFromQuestRows(quests: SkyHelperQuest[], sourceDate: string) {
    const guides = new Map<CandleGuideKind, CandleGuide>();

    for (const quest of quests) {
        const kind = getQuestRowCandleGuideKind(quest.title);
        if (!kind || guides.has(kind)) {
            continue;
        }

        const guide = createCandleGuide(kind, quest, sourceDate);
        if (guide) {
            guides.set(kind, guide);
        }
    }

    return guides;
}

function createCandleGuide(kind: CandleGuideKind, group: SkyHelperGuideGroup | null, sourceDate: string) {
    if (!group || isSkyHelperTitleError(group.title) || !isCurrentGuideGroup(group, sourceDate)) {
        return null;
    }

    return {
        kind,
        title: group.title,
        realm: getCandleGuideRealm(group.title),
        ...getFirstMediaUrls(group.images),
    };
}

function isCurrentGuideGroup(group: SkyHelperGuideGroup, sourceDate: string) {
    return getSkyDateKeyFromIsoDate(group.date) === getSkyDateKeyFromIsoDate(sourceDate);
}

function getFirstMediaUrls(mediaItems: SkyHelperMedia[]) {
    const urls = {
        visualGuideUrl: null as string | null,
        videoGuideUrl: null as string | null,
    };

    for (const mediaItem of mediaItems) {
        const mediaType = classifyAttachmentUrl(mediaItem.url);

        if (mediaType === "image" && urls.visualGuideUrl === null) {
            urls.visualGuideUrl = mediaItem.url;
        }

        if (mediaType === "video" && urls.videoGuideUrl === null) {
            urls.videoGuideUrl = mediaItem.url;
        }
    }

    return urls;
}

function createExternalQuest(apiQuest: ExternalSkyHelperQuest): DailyQuest {
    return {
        type: "SkyHelper Quest",
        realm: "Unknown (?)",
        questName: apiQuest.title,
        meetUpLine: null,
        iconUrl: "",
        visualGuideUrl: apiQuest.visualGuideUrl,
        videoGuideUrl: apiQuest.videoGuideUrl,
    };
}

function getSingleMatchedRealm(quests: Quest[]) {
    const matchedRealms = new Set(
        quests
            .filter((quest) => quest.id !== undefined && !NON_REAL_REALMS.has(quest.realm))
            .map((quest) => quest.realm),
    );

    if (matchedRealms.size !== 1) {
        return null;
    }

    return [...matchedRealms][0];
}

// The game shows "Meet up with <spirit> in <area>" until the player meets the spirit. Its servers pick the area each
// day, so only the day's source title has it, written before the task: "Meet up with X in Y - <task>".
function getMeetUpLine(title: string) {
    return title.match(/^(Meet up with .+? in .+?)\s+-\s+\S/i)?.[1] ?? null;
}

function removeVideoGuideSuffix(title: string) {
    return title.replace(/\s*-\s*video guide\s*$/i, "");
}

function isGenericDailyQuestGuideTitle(title: string) {
    return /^daily quest guide\s*-?\s*$/i.test(title);
}

function isSkyHelperTitleError(title: string) {
    return /^\[quest title error\]:/i.test(title);
}

function isSkyHelperCandleGuideTitle(title: string) {
    return /(?:seasonal|treasure) candle locations?/i.test(title);
}

function getQuestRowCandleGuideKind(title: string): CandleGuideKind | null {
    if (/seasonal candle locations?/i.test(title)) {
        return "seasonal-candles";
    }

    if (/treasure candle locations?/i.test(title)) {
        return "candle-cakes";
    }

    return null;
}

function getCandleGuideRealm(title: string) {
    const normalizedTitle = normalizeQuestTitle(title);

    return CANDLE_GUIDE_REALMS.find((realm) => normalizedTitle.includes(normalizeQuestTitle(realm))) ?? null;
}

function getUrlPathname(url: string) {
    try {
        return new URL(url).pathname;
    } catch {
        return url.split("?")[0] ?? url;
    }
}

function isCloudflareChallengePage(html: string) {
    return /<title>\s*Just a moment\.\.\.\s*<\/title>/i.test(html);
}

function getHtmlTextLines(html: string) {
    return html
        .replace(/<script[\s\S]*?<\/script>/gi, " ")
        .replace(/<style[\s\S]*?<\/style>/gi, " ")
        .replace(/<[^>]+>/g, "\n")
        .split(/\r?\n/)
        .map((line) => decodeBasicHtmlEntities(line).replace(/\s+/g, " ").trim().replace(/^#+\s*/, ""))
        .filter(Boolean);
}

function decodeBasicHtmlEntities(value: string) {
    return value
        .replace(/&nbsp;/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, "\"")
        .replace(/&#39;/g, "'");
}

function getThatSkyDailyGuidesSourceDate(lines: string[]) {
    const dateLine = lines.find((line) => (
        /^(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday), \d{1,2} [A-Z][a-z]+ \d{4}$/.test(line)
    ));

    if (!dateLine) {
        return null;
    }

    return toThatSkyDailyGuidesSourceDate(dateLine);
}

function toThatSkyDailyGuidesSourceDate(dateLine: string) {
    const match = dateLine.match(/^\w+, (\d{1,2}) ([A-Z][a-z]+) (\d{4})$/);
    if (!match) {
        return null;
    }

    const [, day, monthName, year] = match;
    const month = getMonthNumber(monthName);
    if (!month) {
        return null;
    }

    return `${year}-${month.toString().padStart(2, "0")}-${Number(day).toString().padStart(2, "0")}T12:00:00.000-07:00`;
}

function getMonthNumber(monthName: string) {
    const monthNames = [
        "January",
        "February",
        "March",
        "April",
        "May",
        "June",
        "July",
        "August",
        "September",
        "October",
        "November",
        "December",
    ];
    const index = monthNames.indexOf(monthName);

    return index === -1 ? null : index + 1;
}

function getThatSkyDailyGuideQuests(lines: string[]) {
    const questsStart = lines.findIndex((line) => line === "Quests");
    if (questsStart === -1) {
        return [];
    }

    const quests: string[] = [];

    for (const line of lines.slice(questsStart + 1)) {
        const questMatch = line.match(/^\d+\.\s*(.+)$/);
        if (questMatch) {
            quests.push(questMatch[1]);
        }

        if (quests.length === QUEST_LIMIT) {
            return quests;
        }

        if (quests.length > 0 && /^[A-Z][A-Za-z ]+$/.test(line) && !questMatch) {
            return quests;
        }
    }

    return quests;
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null;
}

function getQuestRecords(value: unknown) {
    if (!isRecord(value) || !Array.isArray(value.quests)) {
        return null;
    }

    const quests: Record<string, unknown>[] = [];

    for (const quest of value.quests) {
        if (!isRecord(quest)) {
            return null;
        }

        quests.push(quest);
    }

    return quests;
}

function parseOptionalGuideGroup(value: unknown) {
    if (value === undefined || value === null) {
        return null;
    }

    if (!isRecord(value)) {
        return undefined;
    }

    return parseGuideGroup(value) ?? undefined;
}

function parseGuideGroups(records: Record<string, unknown>[]) {
    const groups: SkyHelperGuideGroup[] = [];

    for (const record of records) {
        const group = parseGuideGroup(record);

        if (!group) {
            return null;
        }

        groups.push(group);
    }

    return groups;
}

function getSkyHelperSourceDate(value: Record<string, unknown>, quests: SkyHelperQuest[]) {
    return getLatestQuestDate(quests) ?? (typeof value.last_updated === "string" ? value.last_updated : null);
}

function getLatestQuestDate(quests: SkyHelperQuest[]) {
    const questDates = quests
        .map((quest) => ({
            date: quest.date,
            time: new Date(quest.date).getTime(),
        }))
        .filter((quest): quest is { date: string; time: number } => Number.isFinite(quest.time));

    return questDates.sort((left, right) => right.time - left.time)[0]?.date ?? null;
}

function parseGuideGroup(record: Record<string, unknown>) {
    if (typeof record.title !== "string" || typeof record.date !== "string" || !Array.isArray(record.images)) {
        return null;
    }

    const images = parseMediaItems(record.images);

    if (!images) {
        return null;
    }

    return {
        title: record.title,
        date: record.date,
        images,
    };
}

function parseMediaItems(items: unknown[]) {
    const mediaItems: SkyHelperMedia[] = [];

    for (const item of items) {
        if (!isRecord(item) || typeof item.url !== "string") {
            return null;
        }

        const by = item.by;
        const source = item.source;
        if (
            (by !== undefined && typeof by !== "string") ||
            (source !== undefined && typeof source !== "string")
        ) {
            return null;
        }

        if (isExpiredAttachment(item.url)) continue;

        mediaItems.push({
            url: item.url,
            ...(by === undefined ? {} : {by}),
            ...(source === undefined ? {} : {source}),
        });
    }

    return mediaItems;
}

function parseCandleGuides(value: unknown) {
    if (!Array.isArray(value)) {
        return null;
    }

    const candleGuides: CandleGuide[] = [];

    for (const guide of value) {
        if (!isRecord(guide) || !isCandleGuideKind(guide.kind) || typeof guide.title !== "string") {
            return null;
        }

        const realm = guide.realm;
        const visualGuideUrl = guide.visualGuideUrl;
        const videoGuideUrl = guide.videoGuideUrl;

        if (!isStringOrNull(realm) || !isStringOrNull(visualGuideUrl) || !isStringOrNull(videoGuideUrl)) {
            return null;
        }

        candleGuides.push({
            kind: guide.kind,
            title: guide.title,
            realm,
            visualGuideUrl,
            videoGuideUrl,
        });
    }

    return candleGuides;
}

function isCandleGuideKind(value: unknown): value is CandleGuideKind {
    return value === "seasonal-candles" || value === "candle-cakes";
}

function isStringOrNull(value: unknown): value is string | null {
    return value === null || typeof value === "string";
}
