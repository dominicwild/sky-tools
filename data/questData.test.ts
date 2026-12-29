import {existsSync, readdirSync} from "node:fs";
import {join} from "node:path";
import {describe, expect, it} from "vitest";
import {questImageFileNames} from "../lib/quest-image-names";
import {questsData} from "./questData";

describe("questsData", () => {
    it("has unique IDs", () => {
        const questIds = questsData.map((quest) => quest.id);

        expect(new Set(questIds).size).toBe(questIds.length);
    });

    it("shows a different sapling location for each realm", () => {
        const saplings = questsData.filter(quest => quest.gameQuestId?.startsWith("cherry_sappling_"));
        expect(new Set(saplings.map(quest => quest.visualGuideUrl)).size).toBe(saplings.length);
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

    it("has a paired thumbnail for every image and no unused thumbnails", () => {
        const namedImages = new Set(questImageFileNames(questsData));
        const thumbnails = readdirSync(join(process.cwd(), "skyImagesThumbs"));

        expect(new Set(thumbnails)).toEqual(namedImages);
    });
});
