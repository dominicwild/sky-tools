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

let redisClient: Redis | null = null;

function getRedisClient(): Redis {
    if (redisClient === null) {
        redisClient = new Redis(`rediss://default:${process.env.REDIS_TOKEN}@${process.env.REDIS_URL}:6379`);
    }

    return redisClient;
}

const EXTERNAL_FETCH_TIMEOUT_MS = 4000;

const SKY_HELPER_QUESTS_URL = "https://api.skyhelper.xyz/update/quests";
const THAT_SKY_DAILY_GUIDES_URL = "https://r.jina.ai/http://https://thatskyapplication.com/daily-guides";
const SKY_HELPER_CACHE_TTL_SECONDS = 60 * 5;
const SKY_HELPER_MATCH_CACHE_VERSION = "v87";
const MAX_QUEST_FIELDS_PER_DAY = 50;
const MAX_QUEST_COUNT = 500;
const QUEST_COUNT_TTL_SECONDS = 60 * 60 * 24 * 2;
const localQuestsByTitle = createLocalQuestTitleIndex(questsData);
const validQuestIds = new Set(questsData.map((quest) => quest.id).filter((questId): questId is number => questId !== undefined));

export async function getSkyHelperQuestDisplayData(): Promise<DailyQuestDisplayData> {
    noStore();

    const skyDateKey = getSkyDate();
    const client = getRedisClient();
    const [skyHelperResponse, rawCounts] = await Promise.all([
        getSkyHelperQuestMatchResponse(),
        client.hgetall(skyDateKey),
    ]);
    const {counts, rejectedFields} = parseUserQuestCounts(rawCounts, validQuestIds);
    if (rejectedFields.length > 0) {
        console.warn(`Rejected quest count fields for ${skyDateKey}:`, rejectedFields);
    }
    return resolveDailyQuestDisplayData(skyHelperResponse, questsData, counts);
}

async function getSkyHelperQuestMatchResponse() {
    const client = getRedisClient();
    const currentSkyDate = getSkyDate();
    const key = `sky-daily-api-matches:${SKY_HELPER_MATCH_CACHE_VERSION}:${currentSkyDate}`;
    const cachedResponse = await client.get(key);

    if (cachedResponse) {
        const parsedCachedResponse = parseSkyHelperQuestMatchResponse(cachedResponse);

        if (parsedCachedResponse && isSkyHelperQuestMatchResponseCurrent(parsedCachedResponse, questsData)) {
            return parsedCachedResponse;
        }
    }

    try {
        const response = await fetch(SKY_HELPER_QUESTS_URL, {
            cache: "no-store",
            signal: AbortSignal.timeout(EXTERNAL_FETCH_TIMEOUT_MS),
        });

        if (!response.ok) {
            return null;
        }

        const responseText = await response.text();
        const parsedResponse = parseSkyHelperQuestApiResponse(responseText);

        if (!parsedResponse) {
            return null;
        }

        if (getSkyDateKeyFromIsoDate(parsedResponse.sourceDate) === currentSkyDate) {
            const questMatchResponse = createSkyHelperQuestMatchResponse(
                parsedResponse,
                (title) => getMatchingLocalQuestId(title, localQuestsByTitle),
            );

            const completeQuestMatchResponse = await addMissingQuestsFromThatSky(questMatchResponse, currentSkyDate);

            await client.set(key, JSON.stringify(completeQuestMatchResponse), "EX", SKY_HELPER_CACHE_TTL_SECONDS);
            return completeQuestMatchResponse;
        }
    } catch {
        return getThatSkyDailyGuidesQuestMatchResponse(currentSkyDate);
    }

    return getThatSkyDailyGuidesQuestMatchResponse(currentSkyDate);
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
        const response = await fetch(THAT_SKY_DAILY_GUIDES_URL, {
            cache: "no-store",
            signal: AbortSignal.timeout(EXTERNAL_FETCH_TIMEOUT_MS),
        });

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
    } catch {
        return null;
    }
}

export async function incrementQuest(id: number) {
    if (process.env.NODE_ENV !== 'production') {
        return;
    }

    if (!validQuestIds.has(id)) {
        return;
    }

    const client = getRedisClient();
    const key = getSkyDate();
    const field = String(id);
    const isNewField = (await client.hexists(key, field)) === 0;

    if (isNewField && (await client.hlen(key)) >= MAX_QUEST_FIELDS_PER_DAY) {
        return;
    }

    const nextCount = await client.hincrby(key, field, 1);
    if (nextCount > MAX_QUEST_COUNT) {
        await client.hset(key, field, MAX_QUEST_COUNT);
    }

    await client.expire(key, QUEST_COUNT_TTL_SECONDS, "NX");
}
