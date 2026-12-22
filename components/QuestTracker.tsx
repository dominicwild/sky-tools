"use client"

import {Suspense, use, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState} from "react"
import dynamic from "next/dynamic";
import Link from "next/link";
import {CalendarDays} from "lucide-react";
import QuestSearch from "@/components/QuestSearch";
import SeasonCountdown, {type SeasonEntrySummary} from "@/components/SeasonCountdown";
import {Button} from "@/components/ui/button";
import QuestCard from "@/components/QuestCard";
import EmptyQuestSlot from "@/components/EmptyQuestSlot";
import QuestLoadingSlot from "@/components/QuestLoadingSlot";
import CandleGuideSection from "@/components/CandleGuideSection";
import {incrementQuest} from "@/server/redis";
import {getSkyDate} from "@/lib/utils";
import type {DailyQuestDisplayData} from "@/lib/daily-quest-source";
import type {DailyQuest, GuideMedia, Quest} from "@/lib/quest-types";
import {canSelectQuest, isQuestSelected} from "@/lib/quest-selection";
import {searchQuests} from "@/lib/quest-search";

const VisualGuideDialog = dynamic(() => import("./VisualGuideDialog"), {ssr: false});
const VideoGuideDialog = dynamic(() => import("@/components/VideoGuideDialog"), {ssr: false});

interface QuestTrackerProps {
    skyHelperQuestData: Promise<DailyQuestDisplayData>
    seasons: readonly SeasonEntrySummary[]
}

function parseStoredQuestIds(rawValue: string | null): number[] {
    if (!rawValue) {
        return []
    }

    try {
        const parsed: unknown = JSON.parse(rawValue)
        if (!Array.isArray(parsed)) {
            return []
        }

        return parsed.filter((id): id is number => typeof id === "number")
    } catch {
        return []
    }
}

function readStoredQuestIds(dateKey: string): number[] {
    try {
        return parseStoredQuestIds(localStorage.getItem(dateKey))
    } catch {
        return []
    }
}

function writeStoredQuestIds(dateKey: string, questIds: number[]): void {
    try {
        localStorage.setItem(dateKey, JSON.stringify(questIds))
    } catch {
        // Blocked or full storage must not stop the user from selecting quests.
    }
}

export default function QuestTracker({skyHelperQuestData, seasons}: Readonly<QuestTrackerProps>) {
    const [questData, setQuestData] = useState<DailyQuestDisplayData>({quests: [], candleGuides: []})
    const [isQuestDataLoading, setIsQuestDataLoading] = useState(true)
    const [selectedQuests, setSelectedQuests] = useState<DailyQuest[]>([])
    const [searchQuery, setSearchQuery] = useState("")
    const [allQuests, setAllQuests] = useState<Quest[] | null>(null)
    const deferredSearchQuery = useDeferredValue(searchQuery)
    const hasEditedSelectedQuests = useRef(false)
    const trackedQuestsByDate = useRef<Map<string, Set<number>>>(new Map())
    const loadingQuestsRef = useRef(false)
    const [visualGuideDialog, setVisualGuideDialog] = useState<{
        isOpen: boolean
        quest: GuideMedia | null
    }>({isOpen: false, quest: null})
    const [videoGuideDialog, setVideoGuideDialog] = useState<{
        isOpen: boolean
        quest: GuideMedia | null
    }>({isOpen: false, quest: null})

    const loadAllQuests = useCallback(() => {
        if (allQuests !== null || loadingQuestsRef.current) return
        loadingQuestsRef.current = true
        void import("@/data/questData").then((mod) => {
            setAllQuests(mod.questsData)
        })
    }, [allQuests])

    const filteredQuests = useMemo(
        () => (allQuests ? searchQuests(allQuests, deferredSearchQuery) : []),
        [allQuests, deferredSearchQuery],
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
        let trackedToday = trackedQuestsByDate.current.get(todaysDate);
        if (!trackedToday) {
            trackedToday = new Set<number>();
            trackedQuestsByDate.current.set(todaysDate, trackedToday);
        }

        if (trackedToday.has(quest.id)) {
            return;
        }

        const storedQuestIds = readStoredQuestIds(todaysDate);
        if (storedQuestIds.includes(quest.id)) {
            trackedToday.add(quest.id);
            return;
        }

        trackedToday.add(quest.id);
        writeStoredQuestIds(todaysDate, [...storedQuestIds, quest.id]);
        incrementQuest(quest.id);
    }

    const getTodaysCopy = (quest: Quest): DailyQuest => (
        questData.quests.find((todaysQuest) => isQuestSelected(quest, [todaysQuest])) ?? {...quest, meetUpLine: null}
    )

    const addQuest = (quest: Quest) => {
        if (!canSelectQuest(quest, selectedQuests)) {
            return
        }

        hasEditedSelectedQuests.current = true
        setSelectedQuests((currentSelectedQuests) => {
            if (!canSelectQuest(quest, currentSelectedQuests)) {
                return currentSelectedQuests
            }

            return [...currentSelectedQuests, getTodaysCopy(quest)]
        })

        setSearchQuery("")
        const searchInput = document.getElementById("quest-search")
        if (searchInput) {
            searchInput.focus()
        }

        trackQuestSelection(quest);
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
                <div className="mb-8 text-center">
                    <img
                        className={"relative h-auto max-w-full"}
                        src={"/sky-logo.webp"}
                        alt="Sky Quest Tracker"
                        width={800}
                        height={420}
                        fetchPriority="high"
                    />
                    <div className="relative">
                        <SeasonCountdown seasons={seasons} />
                        <h1 className="sky-heading text-[clamp(1.25rem,10vw_-_1rem,1.5rem)] leading-8 font-semibold">
                            Daily Quest Tracker
                        </h1>
                        <Link
                            href="/calendar"
                            aria-label="Calendar"
                            className="absolute right-0 top-1/2 inline-flex -translate-y-1/2 cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-sky-950/70 px-2 py-1.5 text-sm font-medium text-white transition-colors hover:bg-sky-950/85 sm:px-3"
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
                    allQuests={allQuests}
                    onEnsureQuestsLoaded={loadAllQuests}
                    addQuest={addQuest}
                    selectedQuests={selectedQuests}
                />

                {visualGuideDialog.isOpen && (
                    <VisualGuideDialog
                        isOpen={visualGuideDialog.isOpen}
                        quest={visualGuideDialog.quest}
                        onClose={closeVisualGuideDialog}
                    />
                )}

                {videoGuideDialog.isOpen && (
                    <VideoGuideDialog
                        isOpen={videoGuideDialog.isOpen}
                        quest={videoGuideDialog.quest}
                        onClose={closeVideoGuideDialog}
                    />
                )}

                <div className="w-full relative z-10">
                    {selectedQuests.length > 0 && (
                        <div className="mb-4 flex justify-between items-center">
                            <h3 className="sky-heading text-xl font-semibold">
                                Daily Quests ({selectedQuests.length}/4)
                            </h3>
                            <Button
                                variant="outline"
                                size="sm"
                                className="cursor-pointer border-none bg-sky-800/85 text-white hover:bg-sky-900 hover:text-white dark:bg-white/8 dark:backdrop-blur-sm dark:hover:bg-white/15 dark:focus-visible:ring-sky-200"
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
                                    className="w-full"
                                >
                                    <QuestCard
                                        quest={quest}
                                        onRemove={removeQuest}
                                        onOpenVisualGuide={openVisualGuideDialog}
                                        onOpenVideoGuide={openVideoGuideDialog}
                                    />
                                </div>
                            ))}

                            {selectedQuests.length === 0 && (
                                <div className="w-full">
                                    {isQuestDataLoading ? <QuestLoadingSlot/> : <EmptyQuestSlot/>}
                                </div>
                            )}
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
