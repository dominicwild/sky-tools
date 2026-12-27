import {Dialog, DialogContent, DialogDescription, DialogTitle} from "@/components/ui/dialog";
import {cn} from "@/lib/utils";
import {isDirectVideoUrl} from "@/lib/video-guide-url";
import type {GuideMedia} from "@/lib/quest-types";

interface VideoGuideDialogProps {
    isOpen: boolean
    quest: GuideMedia | null
    onClose: () => void
}

export default function VideoGuideDialog({isOpen, quest, onClose}: VideoGuideDialogProps) {
    const videoGuideUrl = quest?.videoGuideUrl;

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <DialogContent
                className={cn(
                    // The video takes all the room the screen has. The close button sits outside it: above when the screen is tall, beside when it is wide.
                    "block border-none bg-black p-0 text-white",
                    "w-[min(100vw-1rem,(100dvh-7rem)*16/9)] max-w-none sm:max-w-none",
                    "landscape:w-[min(100vw-7rem,(100dvh-1rem)*16/9)]",
                    "[&>button]:-top-12 [&>button]:right-0 [&>button]:m-0 [&>button]:rounded-full [&>button]:bg-black/70 [&>button]:opacity-100",
                    "landscape:[&>button]:top-0 landscape:[&>button]:-right-12",
                )}
                onOpenAutoFocus={(event) => event.preventDefault()}>
                <DialogTitle className="sr-only">Video Guide</DialogTitle>
                <DialogDescription className="sr-only">
                    Video guide for {quest?.questName ?? "the selected quest"}.
                </DialogDescription>
                <div>
                    {videoGuideUrl ? (
                        <div className="aspect-video w-full rounded-lg overflow-hidden">
                            {isDirectVideoUrl(videoGuideUrl) ? (
                                <video
                                    className="w-full h-full"
                                    src={videoGuideUrl}
                                    title={`${quest.questName} video guide`}
                                    controls
                                />
                            ) : (
                                <iframe
                                    className="w-full h-full"
                                    src={getYouTubeEmbedUrl(videoGuideUrl)}
                                    title={`${quest.questName} video guide`}
                                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                    allowFullScreen
                                ></iframe>
                            )}
                        </div>
                    ) : (
                        <div className="text-center py-12 text-gray-400">No video guide available</div>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    )
}

function getYouTubeEmbedUrl(url: string) {
    return url
        .replace("youtu.be/", "youtube.com/embed/")
        .replace("youtube.com/watch?v=", "youtube.com/embed/")
        .replace(/([?&])t=(\d+)s?/, "$1start=$2")
}
