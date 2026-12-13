import axios from "axios";
import * as cheerio from "cheerio";
import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import type { AnyNode } from "domhandler";
import { encodeGuideImage, GUIDE_IMAGE_DIR, writeGuideThumbnail } from "./guideImages";
import {
    APP_LOCAL_DATA_PATH,
    APP_QUEST_DATA_PATH,
    type AppQuestItem,
    isQuestItem,
    type QuestItem,
    type QuestType,
    readAppQuestData,
    readQuestArray,
} from "./questDataFile";

const WIKI_API_URL = "https://sky-children-of-the-light.fandom.com/api.php";
const WIKI_PAGE = "Quests";
const SCRIPT_DIR = path.resolve(__dirname, "..");
const RAW_DATA_PATH = path.join(SCRIPT_DIR, "skyData.json");
const SCRIPT_LOCAL_DATA_PATH = path.join(SCRIPT_DIR, "skyDataLocal.json");
const FALLBACK_HTML_PATH = path.join(SCRIPT_DIR, "mainQuestPage.html");

type ParsedWikiResponse = {
    parse?: {
        text?: {
            "*": string;
        };
    };
};

type SyncOptions = {
    dryRun: boolean;
    useLocalHtml: boolean;
};

function normalizeQuestName(name: string): string {
    return name.replace(/\[\d+]/g, "").replace(/\s+/g, " ").trim();
}

function cleanHeading(heading: string): string {
    return heading.replace(/\[\]$/, "").trim();
}

function getQuestKey(item: Pick<QuestItem, "type" | "realm" | "questName">): string {
    return `${item.type}|${item.realm}|${normalizeQuestName(item.questName)}`;
}

function parseArgs(): SyncOptions {
    const args = new Set(process.argv.slice(2));

    return {
        dryRun: args.has("--dry-run"),
        useLocalHtml: args.has("--local-html"),
    };
}

function isRemoteUrl(value: string | null): value is string {
    return typeof value === "string" && /^https?:\/\//.test(value);
}

function isLocalAsset(value: string | null): value is string {
    return typeof value === "string" && value.length > 0 && !isRemoteUrl(value);
}

async function fetchWikiHtml(options: SyncOptions): Promise<string> {
    if (options.useLocalHtml) {
        console.log(`Reading local HTML from ${FALLBACK_HTML_PATH}`);
        return fs.readFile(FALLBACK_HTML_PATH, "utf-8");
    }

    console.log(`Fetching ${WIKI_PAGE} from ${WIKI_API_URL}`);
    const response = await axios.get<ParsedWikiResponse>(WIKI_API_URL, {
        params: {
            action: "parse",
            page: WIKI_PAGE,
            prop: "text",
            format: "json",
            origin: "*",
        },
        headers: {
            "User-Agent": "sky-tools quest-sync",
        },
    });

    const html = response.data.parse?.text?.["*"];
    if (!html) {
        throw new Error("Wiki API response did not include parsed HTML");
    }

    return html;
}

function cloneCell($: cheerio.CheerioAPI, cell: cheerio.Cheerio<AnyNode>): cheerio.Cheerio<AnyNode> {
    const clone = cell.clone();
    clone.find(".reference").remove();
    return clone;
}

function getCellText($: cheerio.CheerioAPI, cell: cheerio.Cheerio<AnyNode>): string {
    return normalizeQuestName(cloneCell($, cell).text());
}

function getImageUrlFromCell(cell: cheerio.Cheerio<AnyNode>): string | null {
    const image = cell.find("img").first();
    const src = image.attr("data-src") ?? image.attr("src") ?? null;

    if (!src || src.startsWith("data:image/")) {
        return null;
    }

    return src;
}

function getVideoUrlFromCell(cell: cheerio.Cheerio<AnyNode>): string | null {
    return cell.find("a.external").first().attr("href") ?? null;
}

function parseQuestRow(
    $: cheerio.CheerioAPI,
    cells: cheerio.Cheerio<AnyNode>[],
    type: QuestType,
    realm: string,
    questCellIndex: number,
    visualCellIndex: number,
    videoCellIndex: number,
): QuestItem | null {
    const questCell = cells[questCellIndex];
    const questName = questCell ? getCellText($, questCell) : "";

    if (!questName || cells.length <= visualCellIndex) {
        return null;
    }

    return {
        type,
        realm,
        questName,
        iconUrl: getImageUrlFromCell(questCell),
        visualGuideUrl: getImageUrlFromCell(cells[visualCellIndex]),
        videoGuideUrl: cells[videoCellIndex] ? getVideoUrlFromCell(cells[videoCellIndex]) : null,
    };
}

function parseRealmTables($: cheerio.CheerioAPI): QuestItem[] {
    const quests: QuestItem[] = [];

    $("h3").each((_, heading) => {
        const realm = cleanHeading($(heading).text());
        const tables = $(heading).nextUntil("h3, h2", "table.article-table");

        tables.each((__, table) => {
            const headerText = $(table).find("tr").first().text().replace(/\s+/g, " ").trim();
            const hasSpiritColumn = /\bSpirit\b/.test(headerText);

            $(table).find("tr").each((___, row) => {
                const cells = $(row).find("td").toArray().map((cell) => $(cell));
                const quest = hasSpiritColumn
                    ? parseQuestRow($, cells, "Realm Quest", realm, 0, 2, 3)
                    : parseQuestRow($, cells, "Realm Quest", realm, 0, 1, 2);

                if (quest) {
                    quests.push(quest);
                }
            });
        });
    });

    return quests;
}

function findTableAfterHeading($: cheerio.CheerioAPI, headingText: string): cheerio.Cheerio<AnyNode> {
    const heading = $("h2").filter((_, element) => cleanHeading($(element).text()) === headingText).first();
    return heading.nextAll("table.article-table").first();
}

function parseGeneralTable($: cheerio.CheerioAPI): QuestItem[] {
    const quests: QuestItem[] = [];
    const table = findTableAfterHeading($, "General Quests");

    table.find("tr").each((_, row) => {
        const cells = $(row).find("td").toArray().map((cell) => $(cell));
        if (cells.length < 4) {
            return;
        }

        const quest = parseQuestRow($, cells, "General Quest", "General", 0, 2, 3);
        if (quest) {
            quests.push(quest);
        }
    });

    return quests;
}

function parseSeasonalTable($: cheerio.CheerioAPI): QuestItem[] {
    const quests: QuestItem[] = [];
    const table = findTableAfterHeading($, "Seasonal and Special Event Quests");

    table.find("tr").each((_, row) => {
        const cells = $(row).find("td").toArray().map((cell) => $(cell));
        let quest: QuestItem | null = null;

        if (cells.length >= 4) {
            quest = parseQuestRow($, cells, "Seasonal/Event Quest", "Seasonal/Event", 1, 2, 3);
        } else if (cells.length === 3) {
            quest = parseQuestRow($, cells, "Seasonal/Event Quest", "Seasonal/Event", 0, 1, 2);
        }

        if (quest) {
            quests.push(quest);
        }
    });

    return quests;
}

function parseWikiQuests(html: string): QuestItem[] {
    const $ = cheerio.load(html);
    const quests = [
        ...parseRealmTables($),
        ...parseGeneralTable($),
        ...parseSeasonalTable($),
    ];
    const seenKeys = new Set<string>();

    return quests.filter((quest) => {
        const key = getQuestKey(quest);
        if (seenKeys.has(key)) {
            return false;
        }

        seenKeys.add(key);
        return true;
    });
}

function buildRemoteAssetMap(rawQuests: QuestItem[], localQuests: QuestItem[]): Map<string, string> {
    const localByKey = new Map(localQuests.map((quest) => [getQuestKey(quest), quest]));
    const map = new Map<string, string>();

    for (const rawQuest of rawQuests) {
        const localQuest = localByKey.get(getQuestKey(rawQuest));
        if (!localQuest) {
            continue;
        }

        if (isRemoteUrl(rawQuest.iconUrl) && isLocalAsset(localQuest.iconUrl)) {
            map.set(rawQuest.iconUrl, localQuest.iconUrl);
        }

        if (isRemoteUrl(rawQuest.visualGuideUrl) && isLocalAsset(localQuest.visualGuideUrl)) {
            map.set(rawQuest.visualGuideUrl, localQuest.visualGuideUrl);
        }
    }

    return map;
}

async function downloadImage(url: string, assetMap: Map<string, string>): Promise<string> {
    const existingFilename = assetMap.get(url);
    if (existingFilename) {
        const image = await fs.readFile(path.join(GUIDE_IMAGE_DIR, existingFilename));
        await writeGuideThumbnail(existingFilename, image, url);
        return existingFilename;
    }

    const response = await axios.get<ArrayBuffer>(url, {
        responseType: "arraybuffer",
        timeout: 15000,
        headers: {
            "User-Agent": "sky-tools quest-sync",
        },
    });
    const filename = `${crypto.createHash("sha1").update(url).digest("hex").slice(0, 16)}.webp`;
    const webp = await encodeGuideImage(Buffer.from(response.data), url);

    await fs.mkdir(GUIDE_IMAGE_DIR, { recursive: true });
    await fs.writeFile(path.join(GUIDE_IMAGE_DIR, filename), webp);
    await writeGuideThumbnail(filename, webp, url);
    assetMap.set(url, filename);

    return filename;
}

async function localizeNewQuestAssets(quest: QuestItem, assetMap: Map<string, string>): Promise<QuestItem> {
    const iconUrl = isRemoteUrl(quest.iconUrl)
        ? await downloadImage(quest.iconUrl, assetMap)
        : quest.iconUrl;
    const visualGuideUrl = isRemoteUrl(quest.visualGuideUrl)
        ? await downloadImage(quest.visualGuideUrl, assetMap)
        : quest.visualGuideUrl;

    return {
        ...quest,
        iconUrl,
        visualGuideUrl,
    };
}

function withoutIds(quests: AppQuestItem[]): QuestItem[] {
    return quests.map(({ id: _id, ...quest }) => quest);
}

function toAppQuestDataSource(quests: AppQuestItem[]): string {
    return `import type {Quest} from "@/lib/quest-types";\n\nexport const questsData = ${JSON.stringify(quests, null, 4)} satisfies Quest[]\n`;
}

async function writeJson(filePath: string, data: unknown): Promise<void> {
    await fs.writeFile(filePath, `${JSON.stringify(data, null, 2)}\n`, "utf-8");
}

async function main(): Promise<void> {
    const options = parseArgs();
    const [existingAppQuests, rawScriptQuests, localScriptQuests] = await Promise.all([
        readAppQuestData(),
        readQuestArray(RAW_DATA_PATH, isQuestItem),
        readQuestArray(SCRIPT_LOCAL_DATA_PATH, isQuestItem),
    ]);
    const wikiHtml = await fetchWikiHtml(options);
    const wikiQuests = parseWikiQuests(wikiHtml);
    const existingKeys = new Set(existingAppQuests.map(getQuestKey));
    const rawScriptKeys = new Set(rawScriptQuests.map(getQuestKey));
    const newRawQuests = wikiQuests.filter((quest) => (
        !rawScriptKeys.has(getQuestKey(quest)) && !existingKeys.has(getQuestKey(quest))
    ));
    const rawScriptQuestsToAdd = wikiQuests.filter((quest) => !rawScriptKeys.has(getQuestKey(quest)));
    const remoteAssetMap = buildRemoteAssetMap(rawScriptQuests, [
        ...localScriptQuests,
        ...existingAppQuests,
    ]);

    console.log(`Existing app quests: ${existingAppQuests.length}`);
    console.log(`Wiki quests parsed: ${wikiQuests.length}`);
    console.log(`New quests found: ${newRawQuests.length}`);

    for (const quest of newRawQuests) {
        console.log(`- ${quest.type} / ${quest.realm}: ${quest.questName}`);
    }

    if (options.dryRun || newRawQuests.length === 0) {
        if (options.dryRun) {
            console.log("Dry run complete; no files were changed.");
        }
        return;
    }

    const localizedNewQuests = await Promise.all(
        newRawQuests.map((quest) => localizeNewQuestAssets(quest, remoteAssetMap)),
    );
    const nextQuestId = Math.max(...existingAppQuests.map((quest) => quest.id)) + 1;
    const nextAppQuests = [
        ...existingAppQuests,
        ...localizedNewQuests.map((quest, index) => ({
            ...quest,
            id: nextQuestId + index,
        })),
    ];
    const nextRawScriptQuests = [
        ...rawScriptQuests,
        ...rawScriptQuestsToAdd,
    ];

    await Promise.all([
        writeJson(RAW_DATA_PATH, nextRawScriptQuests),
        writeJson(SCRIPT_LOCAL_DATA_PATH, withoutIds(nextAppQuests)),
        writeJson(APP_LOCAL_DATA_PATH, nextAppQuests),
        fs.writeFile(APP_QUEST_DATA_PATH, toAppQuestDataSource(nextAppQuests), "utf-8"),
    ]);

    console.log("Quest data sync complete.");
}

main().catch((error: unknown) => {
    console.error(error);
    process.exit(1);
});
