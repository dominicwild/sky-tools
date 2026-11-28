import fs from "fs/promises";
import path from "path";

const ROOT_DIR = path.resolve(__dirname, "../..");
export const APP_LOCAL_DATA_PATH = path.join(ROOT_DIR, "data/skyDataLocal.json");
export const APP_QUEST_DATA_PATH = path.join(ROOT_DIR, "data/questData.ts");

export type QuestType = "Realm Quest" | "General Quest" | "Seasonal/Event Quest";

export type QuestItem = {
    type: QuestType;
    realm: string;
    questName: string;
    gameQuestId?: string;
    iconUrl: string | null;
    visualGuideUrl: string | null;
    videoGuideUrl: string | null;
};

export type AppQuestItem = QuestItem & {
    id: number;
};

export function isQuestItem(value: unknown): value is QuestItem {
    if (!value || typeof value !== "object") {
        return false;
    }

    const item = value as Partial<Record<keyof QuestItem, unknown>>;

    return typeof item.type === "string"
        && typeof item.realm === "string"
        && typeof item.questName === "string"
        && (typeof item.iconUrl === "string" || item.iconUrl === null)
        && (typeof item.visualGuideUrl === "string" || item.visualGuideUrl === null)
        && (typeof item.videoGuideUrl === "string" || item.videoGuideUrl === null);
}

function isAppQuestItem(value: unknown): value is AppQuestItem {
    return isQuestItem(value) && typeof (value as { id?: unknown }).id === "number";
}

export async function readQuestArray<T extends QuestItem>(
    filePath: string,
    guard: (value: unknown) => value is T,
): Promise<T[]> {
    try {
        const rawJson = await fs.readFile(filePath, "utf-8");
        const parsed: unknown = JSON.parse(rawJson);

        if (!Array.isArray(parsed) || !parsed.every(guard)) {
            throw new Error("Unexpected quest data shape");
        }

        return parsed;
    } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT") {
            return [];
        }

        throw error;
    }
}

function parseQuestDataTs(source: string): AppQuestItem[] {
    const match = source.match(/export const questsData = ([\s\S]*) satisfies Quest\[]/);
    if (!match) {
        throw new Error("Could not find questsData export in data/questData.ts");
    }

    const parsed: unknown = Function(`return ${match[1]}`)();
    if (!Array.isArray(parsed) || !parsed.every(isAppQuestItem)) {
        throw new Error("Unexpected questsData shape in data/questData.ts");
    }

    return parsed;
}

export async function readAppQuestData(): Promise<AppQuestItem[]> {
    try {
        const source = await fs.readFile(APP_QUEST_DATA_PATH, "utf-8");
        return parseQuestDataTs(source);
    } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
            throw error;
        }

        return readQuestArray(APP_LOCAL_DATA_PATH, isAppQuestItem);
    }
}
