import {normalizeQuestTitle} from "./daily-quest-source";
import type {Quest} from "./quest-types";

const RESULT_LIMIT = 8;
const FILLER_WORDS = new Set(["a", "an", "and", "at", "by", "for", "from", "in", "of", "on", "the", "to", "with"]);
const MATCH_SCORES = {
    exact: 4,
    prefix: 3,
    partial: 2,
    typo: 1,
};
const SEARCHABLE_FIELDS: { field: "questName" | "realm" | "type", weight: number }[] = [
    {field: "questName", weight: 1},
    {field: "realm", weight: 0.6},
    {field: "type", weight: 0.3},
];
const WHOLE_PHRASE_BONUS = 5;

export type HighlightPart = {
    text: string
    isMatch: boolean
};

type RankedQuest = {
    quest: Quest
    matchedWordCount: number
    score: number
    index: number
};

type IndexedQuest = {
    questName: string
    realm: string
    type: string
    normalizedQuestName: string
    fieldWords: readonly { weight: number; words: readonly string[] }[]
};

const indexedQuestCache = new WeakMap<Quest, IndexedQuest>();

function getIndexedQuest(quest: Quest): IndexedQuest {
    const cached = indexedQuestCache.get(quest);
    if (
        cached
        && cached.questName === quest.questName
        && cached.realm === quest.realm
        && cached.type === quest.type
    ) {
        return cached;
    }

    const indexed: IndexedQuest = {
        questName: quest.questName,
        realm: quest.realm,
        type: quest.type,
        normalizedQuestName: normalizeQuestTitle(quest.questName),
        fieldWords: SEARCHABLE_FIELDS.map(({field, weight}) => ({
            weight,
            words: getWords(quest[field]),
        })),
    };
    indexedQuestCache.set(quest, indexed);
    return indexed;
}

export function searchQuests(quests: Quest[], query: string) {
    const queryWords = getQueryWords(query);
    if (queryWords.length === 0) {
        return [];
    }

    const requiredWordCount = queryWords.length - Math.floor(queryWords.length / 3);
    const normalizedQuery = normalizeQuestTitle(query);

    return quests
        .map((quest, index) => rankQuest(quest, index, getIndexedQuest(quest), queryWords, normalizedQuery))
        .filter((rankedQuest) => rankedQuest.matchedWordCount >= requiredWordCount)
        .sort((left, right) => (
            right.matchedWordCount - left.matchedWordCount
            || right.score - left.score
            || left.index - right.index
        ))
        .slice(0, RESULT_LIMIT)
        .map((rankedQuest) => rankedQuest.quest);
}

export function getHighlightParts(text: string, query: string): HighlightPart[] {
    const queryWords = getQueryWords(query);

    return text
        .split(/([\p{L}\p{N}]+)/u)
        .filter(Boolean)
        .map((part) => ({
            text: part,
            isMatch: queryWords.some((queryWord) => getWordMatchScore(queryWord, normalizeQuestTitle(part)) > 0),
        }));
}

function getQueryWords(query: string) {
    const words = getWords(query);
    const meaningfulWords = words.filter((word) => !FILLER_WORDS.has(word));

    return meaningfulWords.length > 0 ? meaningfulWords : words;
}

function getWords(text: string) {
    return normalizeQuestTitle(text).split(" ").filter(Boolean);
}

function rankQuest(
    quest: Quest,
    index: number,
    indexedQuest: IndexedQuest,
    queryWords: string[],
    normalizedQuery: string,
): RankedQuest {
    let matchedWordCount = 0;
    let score = indexedQuest.normalizedQuestName.includes(normalizedQuery) ? WHOLE_PHRASE_BONUS : 0;

    for (const queryWord of queryWords) {
        let bestWordScore = 0;
        for (const {weight, words} of indexedQuest.fieldWords) {
            for (const word of words) {
                const candidate = getWordMatchScore(queryWord, word) * weight;
                if (candidate > bestWordScore) {
                    bestWordScore = candidate;
                }
            }
        }
        if (bestWordScore > 0) {
            matchedWordCount++;
            score += bestWordScore;
        }
    }

    return {
        quest,
        index,
        matchedWordCount,
        score,
    };
}

function getWordMatchScore(queryWord: string, word: string) {
    if (word === queryWord) {
        return MATCH_SCORES.exact;
    }

    if (word.startsWith(queryWord)) {
        return MATCH_SCORES.prefix;
    }

    if (queryWord.length >= 3 && word.includes(queryWord)) {
        return MATCH_SCORES.partial;
    }

    if (isTypoOf(queryWord, word)) {
        return MATCH_SCORES.typo;
    }

    return 0;
}

function isTypoOf(queryWord: string, word: string) {
    if (queryWord.length < 4) {
        return false;
    }

    const allowedEdits = queryWord.length >= 8 ? 2 : 1;
    const lenDiff = Math.abs(queryWord.length - word.length);

    if (lenDiff <= allowedEdits && getEditDistance(queryWord, word) <= allowedEdits) {
        return true;
    }

    if (word.length > queryWord.length) {
        return getEditDistance(queryWord, word.slice(0, queryWord.length)) <= allowedEdits;
    }

    return false;
}

function getEditDistance(left: string, right: string) {
    let previousRow = Array.from({length: right.length + 1}, (_, index) => index);

    for (let leftIndex = 1; leftIndex <= left.length; leftIndex++) {
        const currentRow = [leftIndex];

        for (let rightIndex = 1; rightIndex <= right.length; rightIndex++) {
            const substitutionCost = left[leftIndex - 1] === right[rightIndex - 1] ? 0 : 1;
            currentRow.push(Math.min(
                previousRow[rightIndex] + 1,
                currentRow[rightIndex - 1] + 1,
                previousRow[rightIndex - 1] + substitutionCost,
            ));
        }

        previousRow = currentRow;
    }

    return previousRow[right.length];
}
