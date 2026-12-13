import {existsSync, readdirSync} from "node:fs";
import {join} from "node:path";
import {describe, expect, it} from "vitest";
import {questImageFileNames, questVisualGuideFileNames} from "../lib/quest-image-names";
import {questsData} from "./questData";

describe("questsData", () => {
    it("has unique IDs", () => {
        const questIds = questsData.map((quest) => quest.id);

        expect(new Set(questIds).size).toBe(questIds.length);
    });

    it("has a file in skyImages/ for every image it names", () => {
        const missingImages = questImageFileNames(questsData).filter((fileName) => !existsSync(join(process.cwd(), "skyImages", fileName)));

        expect(missingImages).toEqual([]);
    });

    it("names every file in skyImages/", () => {
        const namedImages = new Set(questImageFileNames(questsData));
        const unusedImages = readdirSync(join(process.cwd(), "skyImages")).filter((fileName) => !namedImages.has(fileName));

        expect(unusedImages).toEqual([]);
    });

    it("has a paired thumbnail in skyImagesThumbs/ for every visual guide it names", () => {
        const missingThumbs = questVisualGuideFileNames(questsData).filter((fileName) => !existsSync(join(process.cwd(), "skyImagesThumbs", fileName)));

        expect(missingThumbs).toEqual([]);
    });

    it("names every file in skyImagesThumbs/", () => {
        const namedGuides = new Set(questVisualGuideFileNames(questsData));
        const unusedThumbs = readdirSync(join(process.cwd(), "skyImagesThumbs")).filter((fileName) => !namedGuides.has(fileName));

        expect(unusedThumbs).toEqual([]);
    });
});
