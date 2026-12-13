import fs from "fs/promises";
import path from "path";
import {questImageFileNames} from "../../lib/quest-image-names";
import {GUIDE_IMAGE_DIR, GUIDE_THUMB_DIR} from "./guideImages";
import {readAppQuestData} from "./questDataFile";

async function main(): Promise<void> {
    const namedImages = new Set(questImageFileNames(await readAppQuestData()));
    // An empty list means the quest data failed to load, not that every image is unused.
    if (namedImages.size === 0) {
        throw new Error("data/questData.ts names no images; refusing to remove anything");
    }

    const unnamedImages = (await fs.readdir(GUIDE_IMAGE_DIR)).filter((fileName) => !namedImages.has(fileName));
    const unnamedThumbs = (await fs.readdir(GUIDE_THUMB_DIR)).filter((fileName) => !namedImages.has(fileName));
    for (const fileName of unnamedThumbs) {
        await fs.rm(path.join(GUIDE_THUMB_DIR, fileName));
    }
    for (const fileName of unnamedImages) {
        await fs.rm(path.join(GUIDE_IMAGE_DIR, fileName));
        console.log(`Removed: skyImages/${fileName}`);
    }

    console.log(unnamedImages.length === 0
        ? "Every file in skyImages is named in data/questData.ts. Nothing removed."
        : `Removed ${unnamedImages.length} file(s) that data/questData.ts does not name.`);
}

main().catch((error: unknown) => {
    console.error(error);
    process.exit(1);
});
