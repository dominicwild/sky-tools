import {randomUUID} from "node:crypto";
import fs from "fs/promises";
import path from "path";
import sharp from "sharp";

export const GUIDE_IMAGE_DIR = path.join(__dirname, "../../skyImages");
export const GUIDE_THUMB_DIR = path.join(__dirname, "../../skyImagesThumbs");

const MAX_SIDE_PX = 2048;
const THUMB_MAX_HEIGHT_PX = 384;
const THUMB_MAX_WIDTH_PX = 768;
const WEBP_OPTIONS = {quality: 80, effort: 6, smartSubsample: true} satisfies sharp.WebpOptions;

export async function encodeGuideImage(input: Buffer, sourceName: string): Promise<Buffer> {
    return encodeImage(input, sourceName, MAX_SIDE_PX, MAX_SIDE_PX);
}

async function encodeImage(input: Buffer, sourceName: string, width: number, height: number): Promise<Buffer> {
    const webp = await sharp(input, {animated: true, autoOrient: true})
        .resize({width, height, fit: "inside", withoutEnlargement: true})
        .webp(WEBP_OPTIONS)
        .toBuffer()
        .catch((error: unknown) => {
            throw new Error(`Could not convert ${sourceName} to WebP`, {cause: error});
        });

    const [inputFrames, outputFrames] = await Promise.all([countFrames(input), countFrames(webp)]);
    if (inputFrames !== outputFrames) {
        throw new Error(`Could not convert ${sourceName} to WebP: it has ${inputFrames} frames but the WebP has ${outputFrames}`);
    }

    return webp;
}

export async function encodeGuideThumbnail(input: Buffer, sourceName: string): Promise<Buffer> {
    const {format, width, height, pageHeight} = await sharp(input).metadata();
    const frameHeight = pageHeight ?? height;
    if (format === "webp" && width <= THUMB_MAX_WIDTH_PX && frameHeight <= THUMB_MAX_HEIGHT_PX) {
        return input;
    }

    return encodeImage(input, sourceName, THUMB_MAX_WIDTH_PX, THUMB_MAX_HEIGHT_PX);
}

export async function writeGuideThumbnail(fileName: string, sourceBuffer: Buffer, sourceName: string): Promise<void> {
    const thumbnail = await encodeGuideThumbnail(sourceBuffer, sourceName);
    await fs.mkdir(GUIDE_THUMB_DIR, {recursive: true});
    const outputPath = path.join(GUIDE_THUMB_DIR, fileName);
    const tempPath = `${outputPath}.${randomUUID()}.tmp`;
    await fs.writeFile(tempPath, thumbnail);
    await fs.rename(tempPath, outputPath);
}

async function countFrames(image: Buffer): Promise<number> {
    const {format, pages} = await sharp(image).metadata();
    return format === "png" ? countPngFrames(image) : pages ?? 1;
}

// sharp reads only the first frame of an animated PNG; the frame count lives in the acTL chunk before the image data.
function countPngFrames(png: Buffer): number {
    let offset = 8;
    while (offset + 8 <= png.length) {
        const chunkType = png.toString("latin1", offset + 4, offset + 8);
        if (chunkType === "acTL") {
            return png.readUInt32BE(offset + 8);
        }
        if (chunkType === "IDAT") {
            return 1;
        }
        offset += 12 + png.readUInt32BE(offset);
    }
    return 1;
}

export async function listIdenticalGuideImages(folder: string, webp: Buffer, excludeFilePath?: string): Promise<string[]> {
    const excludedStat = excludeFilePath ? await fs.stat(excludeFilePath, {bigint: true}) : null;
    const names = (await fs.readdir(folder))
        .filter((name) => path.extname(name) === ".webp")
        .sort();
    const isIdentical = await Promise.all(names.map(async (name) => {
        const filePath = path.join(folder, name);
        const stats = await fs.stat(filePath, {bigint: true});
        if (excludedStat !== null && stats.ino === excludedStat.ino && stats.dev === excludedStat.dev) {
            return false;
        }
        return stats.size === BigInt(webp.length) && webp.equals(await fs.readFile(filePath));
    }));
    return names.filter((_, index) => isIdentical[index]);
}

export async function isConvertedGuideImage(filePath: string, input: Buffer): Promise<boolean> {
    if (path.extname(filePath) !== ".webp") {
        return false;
    }

    const {format, width, height} = await sharp(input).metadata();
    return format === "webp" && Math.max(width, height) <= MAX_SIDE_PX;
}
