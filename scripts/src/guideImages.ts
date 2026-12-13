import fs from "fs/promises";
import path from "path";
import sharp from "sharp";

export const GUIDE_IMAGE_DIR = path.join(__dirname, "../../skyImages");
export const GUIDE_THUMB_DIR = path.join(__dirname, "../../skyImagesThumbs");

const MAX_SIDE_PX = 2048;
const THUMB_MAX_HEIGHT_PX = 384;
const THUMB_MAX_WIDTH_PX = 768;
const ICON_MAX_SIDE_PX = 64;
const WEBP_OPTIONS = {quality: 80, effort: 6, smartSubsample: true} satisfies sharp.WebpOptions;

export async function encodeGuideImage(input: Buffer, sourceName: string): Promise<Buffer> {
    const webp = await sharp(input, {animated: true, autoOrient: true})
        .resize({width: MAX_SIDE_PX, height: MAX_SIDE_PX, fit: "inside", withoutEnlargement: true})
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
    return sharp(input, {page: 0, autoOrient: true})
        .resize({width: THUMB_MAX_WIDTH_PX, height: THUMB_MAX_HEIGHT_PX, fit: "inside", withoutEnlargement: true})
        .webp(WEBP_OPTIONS)
        .toBuffer()
        .catch((error: unknown) => {
            throw new Error(`Could not generate thumbnail for ${sourceName}`, {cause: error});
        });
}

export async function shouldGenerateGuideThumbnail(input: Buffer): Promise<boolean> {
    const {width, height} = await sharp(input).metadata();
    return Math.max(width, height) > ICON_MAX_SIDE_PX;
}

export async function writeGuideThumbnail(fileName: string, sourceBuffer: Buffer, sourceName: string): Promise<Buffer> {
    const thumbnail = await encodeGuideThumbnail(sourceBuffer, sourceName);
    await fs.mkdir(GUIDE_THUMB_DIR, {recursive: true});
    const outputPath = path.join(GUIDE_THUMB_DIR, fileName);
    const tempPath = `${outputPath}.${process.pid}.tmp`;
    await fs.writeFile(tempPath, thumbnail);
    await fs.rename(tempPath, outputPath);
    return thumbnail;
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

export async function listIdenticalGuideImages(folder: string, webp: Buffer): Promise<string[]> {
    const names = (await fs.readdir(folder)).filter((name) => path.extname(name) === ".webp");
    const isIdentical = await Promise.all(names.map(async (name) => {
        const filePath = path.join(folder, name);
        const {size} = await fs.stat(filePath);
        return size === webp.length && webp.equals(await fs.readFile(filePath));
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
