import fs from "fs/promises";
import path from "path";
import {questImageFileNames, questVisualGuideFileNames} from "../../lib/quest-image-names";
import {GUIDE_IMAGE_DIR, GUIDE_THUMB_DIR} from "./guideImages";
import {readAppQuestData} from "./questDataFile";

async function pruneDirectory(dir: string, label: string, keep: Set<string>): Promise<number> {
    const entries = await fs.readdir(dir).catch((error: unknown) => {
        if ((error as NodeJS.ErrnoException).code === "ENOENT") {
            return [];
        }
        throw error;
    });

    const unnamed = entries.filter((fileName) => !keep.has(fileName));
    for (const fileName of unnamed) {
        await fs.rm(path.join(dir, fileName));
        console.log(`Removed: ${label}/${fileName}`);
    }
    return unnamed.length;
}

async function main(): Promise<void> {
    const quests = await readAppQuestData();
    const namedImages = new Set(questImageFileNames(quests));
    // An empty list means the quest data failed to load, not that every image is unused.
    if (namedImages.size === 0) {
        throw new Error("data/questData.ts names no images; refusing to remove anything");
    }

    const namedGuides = new Set(questVisualGuideFileNames(quests));
    const removedImages = await pruneDirectory(GUIDE_IMAGE_DIR, "skyImages", namedImages);
    const removedThumbs = await pruneDirectory(GUIDE_THUMB_DIR, "skyImagesThumbs", namedGuides);

    console.log(removedImages + removedThumbs === 0
        ? "Every file in skyImages and skyImagesThumbs is named in data/questData.ts. Nothing removed."
        : `Removed ${removedImages} image(s) and ${removedThumbs} thumbnail(s) that data/questData.ts does not name.`);
}

main().catch((error: unknown) => {
    console.error(error);
    process.exit(1);
});
