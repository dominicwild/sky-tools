import fs from "fs/promises";
import path from "path";
import {questImageFileNames} from "../../lib/quest-image-names";
import {GUIDE_IMAGE_DIR, GUIDE_THUMB_DIR} from "./guideImages";
import {readAppQuestData} from "./questDataFile";

async function pruneDirectory(directory: string, namedImages: Set<string>): Promise<number> {
    const unnamedImages = (await fs.readdir(directory)).filter((fileName) => !namedImages.has(fileName));
    for (const fileName of unnamedImages) {
        await fs.rm(path.join(directory, fileName));
        console.log(`Removed: ${path.basename(directory)}/${fileName}`);
    }
    return unnamedImages.length;
}

async function main(): Promise<void> {
    const namedImages = new Set(questImageFileNames(await readAppQuestData()));
    // An empty list means the quest data failed to load, not that every image is unused.
    if (namedImages.size === 0) {
        throw new Error("data/questData.ts names no images; refusing to remove anything");
    }

    const removedImages = await pruneDirectory(GUIDE_IMAGE_DIR, namedImages);
    const removedThumbs = await pruneDirectory(GUIDE_THUMB_DIR, namedImages);
    const removedCount = removedImages + removedThumbs;

    console.log(removedCount === 0
        ? "Every file in skyImages is named in data/questData.ts. Nothing removed."
        : `Removed ${removedCount} file(s) that data/questData.ts does not name.`);
}

main().catch((error: unknown) => {
    console.error(error);
    process.exit(1);
});
