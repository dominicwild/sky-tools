import {execFileSync} from "node:child_process";
import {copyFile, link, mkdtemp, readdir, readFile, rm} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import {describe, expect, it} from "vitest";
import {encodeGuideThumbnail, GUIDE_IMAGE_DIR, listIdenticalGuideImages} from "./guideImages";

describe("guide thumbnails", () => {
    it("preserves animation when frames need resizing", async () => {
        const pixels = Buffer.concat([Buffer.alloc(800 * 500 * 3, 255), Buffer.alloc(800 * 500 * 3, 0)]);
        const source = await sharp(pixels, {raw: {width: 800, height: 1000, channels: 3, pageHeight: 500}})
            .webp({loop: 3, delay: [100, 250]}).toBuffer();
        const thumbnail = await encodeGuideThumbnail(source, "large animation");
        const metadata = await sharp(thumbnail, {animated: true}).metadata();

        expect(metadata.pages).toBe(2);
        expect([metadata.width, metadata.pageHeight]).toEqual([614, 384]);
        expect(metadata.loop).toBe(3);
        expect(metadata.delay).toEqual([100, 250]);
    });
    it("keeps every animation frame, its timing and the loop count", async () => {
        const source = await readFile(path.join(GUIDE_IMAGE_DIR, "6870bc2e-35cb-4460-acaa-4280a2974dc6.webp"));
        const thumbnail = await encodeGuideThumbnail(source, "animated dragon guide");
        const original = await sharp(source, {animated: true}).metadata();
        const reduced = await sharp(thumbnail, {animated: true}).metadata();

        expect(original.pages).toBe(172);
        expect(reduced.pages).toBe(original.pages);
        expect(reduced.delay).toEqual(original.delay);
        expect(reduced.loop).toBe(original.loop);
        expect(reduced.pageHeight).toBe(original.pageHeight);
        expect(thumbnail).toEqual(source);
        expect(reduced.width).toBeLessThanOrEqual(768);
    }, 30000);

    it("keeps wide guides in proportion and does not enlarge small images", async () => {
        const wide = await sharp({create: {width: 2000, height: 500, channels: 4, background: "white"}}).png().toBuffer();
        const small = await sharp({create: {width: 24, height: 24, channels: 4, background: "white"}}).png().toBuffer();

        const wideMetadata = await sharp(await encodeGuideThumbnail(wide, "wide guide")).metadata();
        const smallMetadata = await sharp(await encodeGuideThumbnail(small, "small guide")).metadata();

        expect([wideMetadata.width, wideMetadata.height]).toEqual([768, 192]);
        expect([smallMetadata.width, smallMetadata.height]).toEqual([24, 24]);
    });

    it("rejects invalid images instead of writing a broken thumbnail", async () => {
        await expect(encodeGuideThumbnail(Buffer.from("not an image"), "broken guide")).rejects.toThrow();
    });
});

function runConvertGuideImages(filePath: string): string {
    const scriptsDir = path.resolve(__dirname, "..");
    const tsxBin = path.join(scriptsDir, "node_modules/.bin/tsx");
    const scriptPath = path.join(__dirname, "convertGuideImages.ts");

    return execFileSync(tsxBin, [scriptPath, filePath], {encoding: "utf8"});
}

describe("convertGuideImages", () => {
    it("deletes a duplicate already-converted .webp and reuses the existing copy", async () => {
        const tmpDir = await mkdtemp(path.join(os.tmpdir(), "sky-tools-convert-test-"));
        try {
            const sampleWebp = path.join(GUIDE_IMAGE_DIR, "9857649b-3859-413b-941c-dee139045b1d.webp");
            const existingPath = path.join(tmpDir, "existing.webp");
            const duplicatePath = path.join(tmpDir, "new-duplicate.webp");
            await copyFile(sampleWebp, existingPath);
            await copyFile(sampleWebp, duplicatePath);

            const stdout = runConvertGuideImages(duplicatePath);
            const remainingFiles = (await readdir(tmpDir)).sort();

            expect(remainingFiles).toEqual(["existing.webp"]);
            expect(stdout).toContain("Use existing.webp");
        } finally {
            await rm(tmpDir, {recursive: true, force: true});
        }
    });

    it("keeps a unique already-converted .webp without deleting itself", async () => {
        const tmpDir = await mkdtemp(path.join(os.tmpdir(), "sky-tools-convert-unique-test-"));
        try {
            const sampleWebp = path.join(GUIDE_IMAGE_DIR, "9857649b-3859-413b-941c-dee139045b1d.webp");
            const uniquePath = path.join(tmpDir, "unique.webp");
            await copyFile(sampleWebp, uniquePath);

            const stdout = runConvertGuideImages(uniquePath);
            const remainingFiles = (await readdir(tmpDir)).sort();

            expect(remainingFiles).toEqual(["unique.webp"]);
            expect(stdout).toContain("Already converted:");
        } finally {
            await rm(tmpDir, {recursive: true, force: true});
        }
    });

    it("excludes the same underlying file even when reached through a different filename", async () => {
        const tmpDir = await mkdtemp(path.join(os.tmpdir(), "sky-tools-identical-inode-test-"));
        try {
            const sampleWebp = path.join(GUIDE_IMAGE_DIR, "9857649b-3859-413b-941c-dee139045b1d.webp");
            const webpBuffer = await readFile(sampleWebp);
            const originalPath = path.join(tmpDir, "existing.webp");
            const aliasPath = path.join(tmpDir, "Existing.webp");
            await copyFile(sampleWebp, originalPath);
            await link(originalPath, aliasPath);

            expect(await listIdenticalGuideImages(tmpDir, webpBuffer, aliasPath)).toEqual([]);

            const separateCopyPath = path.join(tmpDir, "separate.webp");
            await copyFile(sampleWebp, separateCopyPath);
            expect(await listIdenticalGuideImages(tmpDir, webpBuffer, aliasPath)).toEqual(["separate.webp"]);
        } finally {
            await rm(tmpDir, {recursive: true, force: true});
        }
    });
});
