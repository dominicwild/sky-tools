"use server"

import Redis from "ioredis"
import {getSkyDate, getSkyDateKeyFromIsoDate} from "@/lib/utils";
import {unstable_noStore as noStore} from 'next/cache';
import {questsData} from "@/data/questData";
import {
    addMissingQuestMatches,
    createSkyHelperQuestMatchResponse,
    createThatSkyDailyGuidesQuestMatchResponse,
    isMissingDailyQuests,
    isSkyHelperQuestMatchResponseCurrent,
    parseThatSkyDailyGuidesHtml,
    parseUserQuestCounts,
    resolveDailyQuestDisplayData,
    validateSkyHelperQuestMatchResponse,
    validateSkyHelperQuestResponse,
    type DailyQuestDisplayData,
    type SkyHelperQuestMatchResponse,
} from "@/lib/daily-quest-source";
import {createLocalQuestTitleIndex, getMatchingLocalQuestId} from "@/server/quest-title-matching";

let redisClient: Redis | undefined;

function getRedisClient(): Redis {
    redisClient ??= new Redis(`rediss://default:${process.env.REDIS_TOKEN}@${process.env.REDIS_URL}:6379`, {
        maxRetriesPerRequest: 1,
        commandTimeout: 1_500,
    });
    return redisClient;
}

const SKY_HELPER_QUESTS_URL = "https://api.skyhelper.xyz/update/quests";
const THAT_SKY_DAILY_GUIDES_URL = "https://r.jina.ai/http://https://thatskyapplication.com/daily-guides";
const SKY_HELPER_CACHE_TTL_SECONDS = 60 * 5;
const SKY_HELPER_MATCH_CACHE_VERSION = "v103";
const GUIDE_TIMEOUT_MS = 4_000;
const MAX_QUEST_FIELDS_PER_DAY = 50;
const MAX_QUEST_COUNT = 500;
const QUEST_COUNT_TTL_SECONDS = 60 * 60 * 24 * 2;
const localQuestsByTitle = createLocalQuestTitleIndex(questsData);
const validQuestIds = new Set(questsData.map((quest) => quest.id).filter((questId): questId is number => questId !== undefined));

export async function getSkyHelperQuestDisplayData(): Promise<DailyQuestDisplayData> {
    noStore();

    const skyDateKey = getSkyDate();
    const data = await loadDailyQuests(skyDateKey);
    const today = getSkyDate();
    return today === skyDateKey ? data : loadDailyQuests(today);
}

async function loadDailyQuests(skyDateKey: string) {
    const [skyHelperResponse, rawCounts] = await Promise.all([
        getSkyHelperQuestMatchResponse(skyDateKey),
        readUserQuestCounts(skyDateKey),
    ]);
    const {counts, rejectedFields} = parseUserQuestCounts(rawCounts, validQuestIds);
    if (rejectedFields.length > 0) {
        console.warn(`Rejected quest count fields for ${skyDateKey}:`, rejectedFields);
    }
    return resolveDailyQuestDisplayData(skyHelperResponse, questsData, counts);
}

function fetchGuide(url: string) {
    return fetch(url, {cache: "no-store", signal: AbortSignal.timeout(GUIDE_TIMEOUT_MS)});
}

async function getSkyHelperQuestMatchResponse(currentSkyDate: string) {
    const key = `sky-daily-api-matches:${SKY_HELPER_MATCH_CACHE_VERSION}:${currentSkyDate}`;
    const cachedResponse = await readCachedQuestMatchResponse(key);

    if (cachedResponse) {
        const parsedCachedResponse = parseSkyHelperQuestMatchResponse(cachedResponse);

        if (parsedCachedResponse && isSkyHelperQuestMatchResponseCurrent(parsedCachedResponse, questsData)) {
            return parsedCachedResponse;
        }
    }

    try {
        const response = await fetchGuide(SKY_HELPER_QUESTS_URL);

        if (response.ok) {
            const responseText = await response.text();
            const parsedResponse = parseSkyHelperQuestApiResponse(responseText);

            if (parsedResponse && getSkyDateKeyFromIsoDate(parsedResponse.sourceDate) === currentSkyDate) {
                const questMatchResponse = createSkyHelperQuestMatchResponse(
                    parsedResponse,
                    (title) => getMatchingLocalQuestId(title, localQuestsByTitle),
                );

                const completeQuestMatchResponse = await addMissingQuestsFromThatSky(questMatchResponse, currentSkyDate);

                await writeCachedQuestMatchResponse(key, completeQuestMatchResponse);
                return completeQuestMatchResponse;
            }
        }
    } catch (error) {
        console.error("Failed to fetch SkyHelper daily quests:", error);
    }

    return getThatSkyDailyGuidesQuestMatchResponse(currentSkyDate);
}

async function readCachedQuestMatchResponse(key: string): Promise<string | null> {
    try {
        return await getRedisClient().get(key);
    } catch (error) {
        console.error(`Failed to read cached quests for ${key}:`, error);
        return null;
    }
}

async function readUserQuestCounts(skyDateKey: string): Promise<Record<string, string>> {
    try {
        return await getRedisClient().hgetall(skyDateKey);
    } catch (error) {
        console.error(`Failed to read user quest counts for ${skyDateKey}:`, error);
        return {};
    }
}

async function writeCachedQuestMatchResponse(key: string, response: SkyHelperQuestMatchResponse): Promise<void> {
    try {
        await getRedisClient().set(key, JSON.stringify(response), "EX", SKY_HELPER_CACHE_TTL_SECONDS);
    } catch (error) {
        console.error(`Failed to cache quests for ${key}:`, error);
    }
}

async function addMissingQuestsFromThatSky(response: SkyHelperQuestMatchResponse, currentSkyDate: string) {
    if (!isMissingDailyQuests(response)) {
        return response;
    }

    const thatSkyResponse = await getThatSkyDailyGuidesQuestMatchResponse(currentSkyDate);
    if (!thatSkyResponse) {
        return response;
    }

    return addMissingQuestMatches(response, thatSkyResponse);
}

function parseSkyHelperQuestApiResponse(responseText: string) {
    try {
        return validateSkyHelperQuestResponse(JSON.parse(responseText));
    } catch {
        return null;
    }
}

function parseSkyHelperQuestMatchResponse(responseText: string): SkyHelperQuestMatchResponse | null {
    try {
        return validateSkyHelperQuestMatchResponse(JSON.parse(responseText));
    } catch {
        return null;
    }
}

async function getThatSkyDailyGuidesQuestMatchResponse(currentSkyDate: string) {
    try {
        const response = await fetchGuide(THAT_SKY_DAILY_GUIDES_URL);

        if (!response.ok) {
            return null;
        }

        const parsedResponse = parseThatSkyDailyGuidesHtml(await response.text());
        if (!parsedResponse || getSkyDateKeyFromIsoDate(parsedResponse.sourceDate) !== currentSkyDate) {
            return null;
        }

        return createThatSkyDailyGuidesQuestMatchResponse(
            parsedResponse,
            (title) => getMatchingLocalQuestId(title, localQuestsByTitle),
        );
    } catch (error) {
        console.error("Failed to fetch thatskyapplication daily quests:", error);
        return null;
    }
}

// A reply can be lost after Redis counts a tick. Check the receipt and update the count together.
const countQuestOnce = `
    local day, receipts = KEYS[1], KEYS[2]
    local quest, receipt = ARGV[1], ARGV[2]
    local count = redis.call("HGET", day, quest)
    if not count and redis.call("HLEN", day) >= tonumber(ARGV[3]) then return 0 end
    if count and tonumber(count) >= tonumber(ARGV[4]) then return 1 end
    if redis.call("SADD", receipts, receipt) == 1 then
        redis.call("HINCRBY", day, quest, 1)
        redis.call("EXPIRE", day, ARGV[5], "NX")
        redis.call("EXPIRE", receipts, ARGV[5], "NX")
    end
    return 1
`;

export async function incrementQuest(id: number, day: string, submissionId: string) {
    if (process.env.NODE_ENV !== "production" || !validQuestIds.has(id) || day !== getSkyDate()
        || typeof submissionId !== "string" || !/^[a-f0-9-]{36}$/.test(submissionId)) {
        return false;
    }

    const accepted = await getRedisClient().eval(
        countQuestOnce, 2, day, `{${day}}:submissions`, id, `${id}:${submissionId}`,
        MAX_QUEST_FIELDS_PER_DAY, MAX_QUEST_COUNT, QUEST_COUNT_TTL_SECONDS,
    );
    return accepted === 1;
}
