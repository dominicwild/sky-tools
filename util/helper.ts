const SKY_IMAGES_CDN_URL = "https://cdn.jsdelivr.net/gh/dominicwild/sky-tools@master/skyImages";
const SKY_IMAGE_THUMBS_CDN_URL = "https://cdn.jsdelivr.net/gh/dominicwild/sky-tools@master/skyImagesThumbs";

function resolveCdnImageUrl(baseUrl: string, imageFileName?: string) {
    if (!imageFileName) {
        return "/placeholder.svg";
    }

    if (imageFileName.startsWith("http://") || imageFileName.startsWith("https://")) {
        return imageFileName;
    }

    return `${baseUrl}/${imageFileName}`;
}

export function getImageUrl(imageFileName?: string) {
    return resolveCdnImageUrl(SKY_IMAGES_CDN_URL, imageFileName);
}

export function getGuideThumbnailUrl(imageFileName?: string) {
    return resolveCdnImageUrl(SKY_IMAGE_THUMBS_CDN_URL, imageFileName);
}
