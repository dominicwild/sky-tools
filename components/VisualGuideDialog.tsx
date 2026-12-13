import {useCallback, useState} from "react";
import {Dialog, DialogContent, DialogDescription, DialogTitle} from "@/components/ui/dialog"
import {getGuideThumbnailUrl, getImageUrl} from "@/util/helper";
import type {GuideMedia} from "@/lib/quest-types";
import {cn} from "@/lib/utils";

interface VisualGuideDialogProps {
    isOpen: boolean
    quest: GuideMedia | null
    onClose: () => void
}

export default function VisualGuideDialog({isOpen, quest, onClose}: Readonly<VisualGuideDialogProps>) {
    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <DialogContent
                className="max-w-[90vw] sm:max-w-[85vw] md:max-w-[80vw] bg-black/80 backdrop-blur-lg border-none text-white"
                onOpenAutoFocus={(event) => event.preventDefault()}>
                <DialogTitle className="sr-only">Visual Guide</DialogTitle>
                <DialogDescription className="sr-only">
                    Expanded visual guide for {quest?.questName ?? "the selected quest"}.
                </DialogDescription>
                <div className="mt-4">
                    {quest?.visualGuideUrl ? (
                        <GuideImage
                            key={quest.visualGuideUrl}
                            imageFileName={quest.visualGuideUrl}
                            alt={`Visual guide for ${quest.questName}`}
                        />
                    ) : (
                        <div className="text-center py-12 text-gray-400">No visual guide available</div>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    )
}

interface GuideImageProps {
    imageFileName: string
    alt: string
}

type FullImageState = "pending" | "sized" | "loaded"

// The quest card has already downloaded the thumbnail, so it stands in for the full image until that loads.
// Once the full image's dimensions arrive, the thumbnail covers its exact box so nothing moves on the swap.
// The thumbnail is hidden, never unmounted: unmounting a node inside the dialog makes Radix move focus onto the dialog.
const thumbnailClassNames: Record<FullImageState, string> = {
    pending: "col-start-1 row-start-1 w-full max-h-[80vh] object-contain",
    sized: "absolute inset-0 size-full object-contain",
    loaded: "hidden",
}

function GuideImage({imageFileName, alt}: Readonly<GuideImageProps>) {
    const [fullImageState, setFullImageState] = useState<FullImageState>("pending");

    const watchFullImageSize = useCallback((fullImage: HTMLImageElement) => {
        const observer = new ResizeObserver(() => {
            if (fullImage.naturalWidth > 0) {
                setFullImageState(state => state === "pending" ? "sized" : state);
                observer.disconnect();
            }
        });
        observer.observe(fullImage);
        return () => observer.disconnect();
    }, []);

    return (
        <div className="relative grid place-items-center">
            <img
                src={getGuideThumbnailUrl(imageFileName)}
                alt=""
                aria-hidden
                className={thumbnailClassNames[fullImageState]}
            />
            <img
                ref={watchFullImageSize}
                src={getImageUrl(imageFileName)}
                alt={alt}
                className={cn("col-start-1 row-start-1 max-h-[80vh] object-contain rounded-lg", fullImageState !== "loaded" && "invisible")}
                onLoad={() => setFullImageState("loaded")}
                onError={(e) => {
                    ;(e.target as HTMLImageElement).src = "/oh-no.png"
                }}
            />
        </div>
    )
}
