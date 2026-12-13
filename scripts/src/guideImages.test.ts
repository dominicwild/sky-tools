import {readFile} from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import {describe, expect, it} from "vitest";
import {encodeGuideThumbnail, GUIDE_IMAGE_DIR} from "./guideImages";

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
