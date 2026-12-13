"use client"

import {type ReactNode, Suspense, use, useCallback, useEffect, useMemo, useRef, useState} from "react"
import dynamic from "next/dynamic";
import Link from "next/link";
import {CalendarDays} from "lucide-react";
import QuestSearch from "@/components/QuestSearch";
import {Button} from "@/components/ui/button";
import QuestCard from "@/components/QuestCard";
import EmptyQuestSlot from "@/components/EmptyQuestSlot";
import QuestLoadingSlot from "@/components/QuestLoadingSlot";
import CandleGuideSection from "@/components/CandleGuideSection";
import {incrementQuest} from "@/server/redis";
import {getSkyDate} from "@/lib/utils";
import type {DailyQuestDisplayData} from "@/lib/daily-quest-source";
import type {DailyQuest, GuideMedia, Quest} from "@/lib/quest-types";
import {isQuestSelected} from "@/lib/quest-selection";
import type {HighlightPart} from "@/lib/quest-search";

const VisualGuideDialog = dynamic(() => import("./VisualGuideDialog"), {ssr: false});
const VideoGuideDialog = dynamic(() => import("@/components/VideoGuideDialog"), {ssr: false});

type SearchCatalog = {
    quests: Quest[];
    searchQuests: (quests: Quest[], query: string) => Quest[];
    getHighlightParts: (text: string, query: string) => HighlightPart[];
};

let searchCatalogPromise: Promise<SearchCatalog> | null = null;

function importSearchCatalog(): Promise<SearchCatalog> {
    if (searchCatalogPromise === null) {
        searchCatalogPromise = Promise.all([
            import("@/data/questData"),
            import("@/lib/quest-search"),
        ]).then(([questDataModule, questSearchModule]) => ({
            quests: questDataModule.questsData,
            searchQuests: questSearchModule.searchQuests,
            getHighlightParts: questSearchModule.getHighlightParts,
        }));
    }

    return searchCatalogPromise;
}

interface QuestTrackerProps {
    skyHelperQuestData: Promise<DailyQuestDisplayData>
    seasonCountdown: ReactNode
}

export default function QuestTracker({skyHelperQuestData, seasonCountdown}: Readonly<QuestTrackerProps>) {
    const [questData, setQuestData] = useState<DailyQuestDisplayData>({quests: [], candleGuides: []})
    const [isQuestDataLoading, setIsQuestDataLoading] = useState(true)
    const [selectedQuests, setSelectedQuests] = useState<DailyQuest[]>([])
    const [searchQuery, setSearchQuery] = useState("")
    const [searchCatalog, setSearchCatalog] = useState<SearchCatalog | null>(null)
    const hasEditedSelectedQuests = useRef(false)
    const [visualGuideDialog, setVisualGuideDialog] = useState<{
        isOpen: boolean
        quest: GuideMedia | null
    }>({isOpen: false, quest: null})
    const [videoGuideDialog, setVideoGuideDialog] = useState<{
        isOpen: boolean
        quest: GuideMedia | null
    }>({isOpen: false, quest: null})

    const ensureSearchCatalog = useCallback(() => {
        if (searchCatalog !== null) {
            return;
        }

        void importSearchCatalog().then((catalog) => {
            setSearchCatalog(catalog);
        });
    }, [searchCatalog]);

    const filteredQuests = useMemo(
        () => (searchCatalog === null ? [] : searchCatalog.searchQuests(searchCatalog.quests, searchQuery)),
        [searchCatalog, searchQuery],
    )

    const defaultSearchQuests = useMemo(
        () => (searchCatalog === null ? [] : searchCatalog.quests.slice(0, 8)),
        [searchCatalog],
    )

    const applySkyHelperQuestData = useCallback((nextQuestData: DailyQuestDisplayData) => {
        setQuestData(nextQuestData)
        setIsQuestDataLoading(false)
        setSelectedQuests((currentSelectedQuests) => {
            if (hasEditedSelectedQuests.current) {
                return currentSelectedQuests
            }

            return nextQuestData.quests
        })
    }, [])

    function trackQuestSelection(quest: Quest) {
        if (quest.id === undefined) {
            return;
        }

        const todaysDate = getSkyDate();
        const selectedQuestData = localStorage.getItem(todaysDate);

        if (!selectedQuestData) {
            incrementQuest(quest.id)
            localStorage.setItem(todaysDate, JSON.stringify([quest.id]))
        } else {
            const selectedQuestsForToday = JSON.parse(selectedQuestData) as number[];
            if (!selectedQuestsForToday.includes(quest.id)) {
                incrementQuest(quest.id)
                localStorage.setItem(todaysDate, JSON.stringify([...selectedQuestsForToday, quest.id]))
            }
        }
    }

    const getTodaysCopy = (quest: Quest): DailyQuest => (
        questData.quests.find((todaysQuest) => isQuestSelected(quest, [todaysQuest])) ?? {...quest, meetUpLine: null}
    )

    const addQuest = (quest: Quest) => {
        hasEditedSelectedQuests.current = true
        trackQuestSelection(quest);

        setSelectedQuests((currentSelectedQuests) => {
            if (currentSelectedQuests.length >= 4 || isQuestSelected(quest, currentSelectedQuests)) {
                return currentSelectedQuests
            }

            return [...currentSelectedQuests, getTodaysCopy(quest)]
        })

        setSearchQuery("")
        const searchInput = document.getElementById("quest-search")
        if (searchInput) {
            searchInput.focus()
        }
    }

    const removeQuest = (quest: DailyQuest) => {
        hasEditedSelectedQuests.current = true
        setSelectedQuests(selectedQuests.filter((q) => q !== quest))
    }

    const clearSelectedQuests = () => {
        hasEditedSelectedQuests.current = true
        setSelectedQuests([])
    }

    const openVisualGuideDialog = (quest: GuideMedia) => {
        setVisualGuideDialog({isOpen: true, quest})
    }

    const closeVisualGuideDialog = () => {
        setVisualGuideDialog(state => ({...state, isOpen: false}))
    }

    const openVideoGuideDialog = (quest: GuideMedia) => {
        setVideoGuideDialog({isOpen: true, quest})
    }

    const closeVideoGuideDialog = () => {
        setVideoGuideDialog((state) => ({...state, isOpen: false}))
    }

    return (
        <div className="min-h-0 flex flex-col items-center justify-start px-4 pb-8">
            <Suspense fallback={null}>
                <SkyHelperQuestDataLoader
                    questData={skyHelperQuestData}
                    onResolve={applySkyHelperQuestData}
                />
            </Suspense>

            <div className="w-full max-w-3xl mx-auto flex flex-col items-center">
                <div className="sky-animate-fade-down mb-8 text-center">
                    <img
                        className={"relative h-auto max-w-full"}
                        src={"/sky-logo.webp"}
                        alt="Sky Quest Tracker"
                        width={800}
                        height={420}
                        fetchPriority="high"
                    />
                    <div className="relative">
                        {seasonCountdown}
                        <h1 className="text-2xl font-semibold text-white/90 drop-shadow-2xl">
                            <span className={"bg-black/1 rounded-full"}>Daily Quest Tracker</span>
                        </h1>
                        <Link
                            href="/calendar"
                            prefetch={false}
                            aria-label="Calendar"
                            className="absolute right-0 top-1/2 inline-flex -translate-y-1/2 cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-sky-950/60 px-2 py-1.5 text-sm font-medium text-white backdrop-blur-md transition-colors hover:bg-sky-950/80 sm:px-3"
                        >
                            <CalendarDays className="h-4 w-4" />
                            <span className="hidden sm:inline">Calendar</span>
                        </Link>
                    </div>
                </div>

                <QuestSearch
                    searchQuery={searchQuery}
                    setSearchQuery={setSearchQuery}
                    filteredQuests={filteredQuests}
                    defaultQuests={defaultSearchQuests}
                    isCatalogLoading={searchCatalog === null}
                    getHighlightParts={searchCatalog?.getHighlightParts}
                    onActivateSearch={ensureSearchCatalog}
                    addQuest={addQuest}
                    selectedQuests={selectedQuests}
                />

                {visualGuideDialog.quest !== null && (
                    <VisualGuideDialog
                        isOpen={visualGuideDialog.isOpen}
                        quest={visualGuideDialog.quest}
                        onClose={closeVisualGuideDialog}
                    />
                )}

                {videoGuideDialog.quest !== null && (
                    <VideoGuideDialog
                        isOpen={videoGuideDialog.isOpen}
                        quest={videoGuideDialog.quest}
                        onClose={closeVideoGuideDialog}
                    />
                )}

                <div className="w-full relative z-10">
                    {selectedQuests.length > 0 && (
                        <div className="sky-animate-fade-in mb-4 flex justify-between items-center">
                            <h3 className="text-xl font-semibold text-white drop-shadow-sm">
                                Daily Quests ({selectedQuests.length}/4)
                            </h3>
                            <Button
                                variant="outline"
                                size="sm"
                                className="bg-sky-700/60 hover:bg-sky-700/80 text-white border-none"
                                onClick={clearSelectedQuests}
                            >
                                Clear All
                            </Button>
                        </div>
                    )}

                    <div className="relative w-full">
                        <div className="grid grid-cols-1 gap-4">
                            {selectedQuests.map((quest) => (
                                <div
                                    key={quest.id ?? `${quest.questName}-${quest.type}`}
                                    className="sky-animate-card-in w-full"
                                >
                                    <QuestCard
                                        quest={quest}
                                        onRemove={removeQuest}
                                        onOpenVisualGuide={openVisualGuideDialog}
                                        onOpenVideoGuide={openVideoGuideDialog}
                                    />
                                </div>
                            ))}

                            <div className="sky-animate-card-in w-full">
                                {selectedQuests.length == 0 && (isQuestDataLoading ? <QuestLoadingSlot/> : <EmptyQuestSlot/>)}
                            </div>
                        </div>
                    </div>

                    <CandleGuideSection
                        candleGuides={questData.candleGuides}
                        onOpenVisualGuide={openVisualGuideDialog}
                        onOpenVideoGuide={openVideoGuideDialog}
                    />
                </div>
            </div>
        </div>
    )
}

function SkyHelperQuestDataLoader({
    questData,
    onResolve,
}: Readonly<{
    questData: Promise<DailyQuestDisplayData>
    onResolve: (questData: DailyQuestDisplayData) => void
}>) {
    const resolvedQuestData = use(questData)

    useEffect(() => {
        onResolve(resolvedQuestData)
    }, [onResolve, resolvedQuestData])

    return null
}
