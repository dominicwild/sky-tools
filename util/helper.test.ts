import {describe, expect, it} from "vitest";
import {getGuideThumbnailUrl, getImageUrl} from "./helper";

describe("guide image URLs", () => {
    it("keeps full-size guides and card thumbnails on jsDelivr in separate directories", () => {
        expect(getImageUrl("guide.webp")).toBe("https://cdn.jsdelivr.net/gh/dominicwild/sky-tools@master/skyImages/guide.webp");
        expect(getGuideThumbnailUrl("guide.webp")).toBe("https://cdn.jsdelivr.net/gh/dominicwild/sky-tools@master/skyImagesThumbs/guide.webp");
    });

    it.each(["https://example.test/guide.png", "http://example.test/guide.png"])("preserves external guide URL %s", (url) => {
        expect(getImageUrl(url)).toBe(url);
        expect(getGuideThumbnailUrl(url)).toBe(url);
    });

    it.each([undefined, ""])("preserves the placeholder for a missing image", (fileName) => {
        expect(getImageUrl(fileName)).toBe("/placeholder.svg");
        expect(getGuideThumbnailUrl(fileName)).toBe("/placeholder.svg");
    });
});
