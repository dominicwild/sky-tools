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

type IndexedField = {
    weight: number
    words: string[]
};

type IndexedQuest = {
    quest: Quest
    index: number
    normalizedQuestName: string
    fieldWords: IndexedField[]
};

const indexedQuestCache = new WeakMap<Quest[], IndexedQuest[]>();
let editRowPrev = new Int32Array(64);
let editRowCurr = new Int32Array(64);

function getIndexedQuests(quests: Quest[]): IndexedQuest[] {
    const cached = indexedQuestCache.get(quests);
    if (cached) {
        return cached;
    }

    const indexed = quests.map((quest, index) => ({
        quest,
        index,
        normalizedQuestName: normalizeQuestTitle(quest.questName),
        fieldWords: SEARCHABLE_FIELDS.map(({field, weight}) => ({
            weight,
            words: getWords(quest[field]),
        })),
    }));

    indexedQuestCache.set(quests, indexed);
    return indexed;
}

export function searchQuests(quests: Quest[], query: string) {
    const queryWords = getQueryWords(query);
    if (queryWords.length === 0) {
        return [];
    }

    const requiredWordCount = queryWords.length - Math.floor(queryWords.length / 3);
    const normalizedQuery = normalizeQuestTitle(query);
    const ranked: RankedQuest[] = [];

    for (const indexedQuest of getIndexedQuests(quests)) {
        const rankedQuest = rankQuest(indexedQuest, queryWords, normalizedQuery);
        if (rankedQuest.matchedWordCount >= requiredWordCount) {
            ranked.push(rankedQuest);
        }
    }

    return ranked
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

function rankQuest(indexedQuest: IndexedQuest, queryWords: string[], normalizedQuery: string): RankedQuest {
    let matchedWordCount = 0;
    let score = indexedQuest.normalizedQuestName.includes(normalizedQuery) ? WHOLE_PHRASE_BONUS : 0;

    for (const queryWord of queryWords) {
        let bestWordScore = -Infinity;

        for (const {weight, words} of indexedQuest.fieldWords) {
            for (const word of words) {
                const candidateScore = getWordMatchScore(queryWord, word) * weight;
                if (candidateScore > bestWordScore) {
                    bestWordScore = candidateScore;
                }
            }
        }

        if (bestWordScore > 0) {
            matchedWordCount++;
        }

        score += bestWordScore;
    }

    return {
        quest: indexedQuest.quest,
        index: indexedQuest.index,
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

    if (isWithinEditDistance(queryWord, word, allowedEdits)) {
        return true;
    }

    return word.length > queryWord.length
        && isWithinEditDistance(queryWord, word.slice(0, queryWord.length), allowedEdits);
}

function isWithinEditDistance(left: string, right: string, maxEdits: number) {
    const leftLen = left.length;
    const rightLen = right.length;

    if (Math.abs(leftLen - rightLen) > maxEdits) {
        return false;
    }

    const needed = rightLen + 1;
    if (editRowPrev.length < needed) {
        editRowPrev = new Int32Array(needed);
        editRowCurr = new Int32Array(needed);
    }

    let previousRow = editRowPrev;
    let currentRow = editRowCurr;

    for (let j = 0; j <= rightLen; j++) {
        previousRow[j] = j;
    }

    for (let i = 1; i <= leftLen; i++) {
        currentRow[0] = i;
        let rowMin = i;
        const leftCode = left.charCodeAt(i - 1);

        for (let j = 1; j <= rightLen; j++) {
            const substitutionCost = leftCode === right.charCodeAt(j - 1) ? 0 : 1;
            const deletion = previousRow[j] + 1;
            const insertion = currentRow[j - 1] + 1;
            const substitution = previousRow[j - 1] + substitutionCost;
            const cell = deletion < insertion
                ? (deletion < substitution ? deletion : substitution)
                : (insertion < substitution ? insertion : substitution);

            currentRow[j] = cell;
            if (cell < rowMin) {
                rowMin = cell;
            }
        }

        if (rowMin > maxEdits) {
            return false;
        }

        const swap = previousRow;
        previousRow = currentRow;
        currentRow = swap;
    }

    return previousRow[rightLen] <= maxEdits;
}
