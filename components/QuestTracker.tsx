"use client"

import {Suspense, use, useCallback, useEffect, useMemo, useRef, useState} from "react"
import {AnimatePresence, motion} from "motion/react"
import Link from "next/link";
import {CalendarDays} from "lucide-react";
import QuestSearch from "@/components/QuestSearch";
import SeasonCountdown from "@/components/SeasonCountdown";
import VisualGuideDialog from "./VisualGuideDialog";
import VideoGuideDialog from "@/components/VideoGuideDialog";
import {Button} from "@/components/ui/button";
import QuestCard from "@/components/QuestCard";
import EmptyQuestSlot from "@/components/EmptyQuestSlot";
import QuestLoadingSlot from "@/components/QuestLoadingSlot";
import CandleGuideSection from "@/components/CandleGuideSection";
import {questsData} from "@/data/questData";
import {incrementQuest} from "@/server/redis";
import {getSkyDate} from "@/lib/utils";
import type {DailyQuestDisplayData} from "@/lib/daily-quest-source";
import type {DailyQuest, GuideMedia, Quest} from "@/lib/quest-types";
import {canSelectQuest, isQuestSelected, MAX_SELECTED_QUESTS} from "@/lib/quest-selection";
import {searchQuests} from "@/lib/quest-search";

interface QuestTrackerProps {
    skyHelperQuestData: Promise<DailyQuestDisplayData>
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

function dailySubmissionId(day: string) {
    const key = `quest-submission:${day}`
    const id = crypto.randomUUID()
    try {
        const existing = localStorage.getItem(key)
        if (existing) return existing
        localStorage.setItem(key, id)
    } catch {
        // Keep retries in this tab safe even when storage is blocked.
    }
    return id
}

export default function QuestTracker({skyHelperQuestData}: Readonly<QuestTrackerProps>) {
    const [questData, setQuestData] = useState<DailyQuestDisplayData>({quests: [], candleGuides: []})
    const [isQuestDataLoading, setIsQuestDataLoading] = useState(true)
    const [selectedQuests, setSelectedQuests] = useState<DailyQuest[]>([])
    const [searchQuery, setSearchQuery] = useState("")
    const hasEditedSelectedQuests = useRef(false)
    const submissions = useRef(new Map<string, {id: string, quests: Set<number>}>())
    const [visualGuideDialog, setVisualGuideDialog] = useState<{
        isOpen: boolean
        quest: GuideMedia | null
    }>({isOpen: false, quest: null})
    const [videoGuideDialog, setVideoGuideDialog] = useState<{
        isOpen: boolean
        quest: GuideMedia | null
    }>({isOpen: false, quest: null})

    const filteredQuests = useMemo(() => searchQuests(questsData, searchQuery), [searchQuery])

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

    async function trackQuestSelection({id}: Quest) {
        if (id === undefined) return

        const day = getSkyDate()
        if (readStoredQuestIds(day).includes(id)) return

        let today = submissions.current.get(day)
        if (!today) {
            today = {id: dailySubmissionId(day), quests: new Set()}
            submissions.current.set(day, today)
        }
        if (today.quests.has(id)) return

        today.quests.add(id)
        try {
            const accepted = await incrementQuest(id, day, today.id)
            if (!accepted) {
                today.quests.delete(id)
                return
            }
            const saved = readStoredQuestIds(day)
            if (!saved.includes(id)) writeStoredQuestIds(day, [...saved, id])
        } catch (error) {
            today.quests.delete(id)
            console.error("Failed to share quest selection:", error)
        }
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

        void trackQuestSelection(quest);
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
                <motion.div
                    className="mb-8 text-center"
                    initial={{opacity: 0, y: -20}}
                    animate={{opacity: 1, y: 0}}
                    transition={{duration: 0.6, ease: "easeOut"}}
                >
                    <img className={"relative"} src={"/sky-logo.webp"} alt="Sky Quest Tracker"/>
                    <div className="relative">
                        <SeasonCountdown />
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
                </motion.div>

                <QuestSearch
                    searchQuery={searchQuery}
                    setSearchQuery={setSearchQuery}
                    filteredQuests={filteredQuests}
                    addQuest={addQuest}
                    selectedQuests={selectedQuests}
                />

                <VisualGuideDialog
                    isOpen={visualGuideDialog.isOpen}
                    quest={visualGuideDialog.quest}
                    onClose={closeVisualGuideDialog}
                />

                <VideoGuideDialog
                    isOpen={videoGuideDialog.isOpen}
                    quest={videoGuideDialog.quest}
                    onClose={closeVideoGuideDialog}
                />

                <div className="w-full relative z-10">
                    <AnimatePresence>
                        {selectedQuests.length > 0 && (
                            <motion.div
                                initial={{opacity: 0}}
                                animate={{opacity: 1}}
                                exit={{opacity: 0}}
                                className="mb-4 flex justify-between items-center"
                            >
                                <h3 className="sky-heading text-xl font-semibold">
                                    Daily Quests ({selectedQuests.length}/{MAX_SELECTED_QUESTS})
                                </h3>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="cursor-pointer border-none bg-sky-800/85 text-white hover:bg-sky-900 hover:text-white dark:bg-white/8 dark:backdrop-blur-sm dark:hover:bg-white/15 dark:focus-visible:ring-sky-200"
                                    onClick={clearSelectedQuests}
                                >
                                    Clear All
                                </Button>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    <div
                        className="relative w-full"
                    >
                        <div className="grid grid-cols-1 gap-4">
                            <AnimatePresence mode="popLayout">
                                {selectedQuests.map((quest) => (
                                    <motion.div
                                        key={quest.id ?? `${quest.questName}-${quest.type}`}
                                        layout
                                        initial={{opacity: 0, scale: 0.8}}
                                        animate={{opacity: 1, scale: 1}}
                                        exit={{opacity: 0, scale: 0.8, transition: {duration: 0.2}}}
                                        transition={{
                                            type: "spring",
                                            stiffness: 500,
                                            damping: 30,
                                            layout: {duration: 0.3},
                                        }}
                                        className="w-full"
                                    >
                                        <QuestCard
                                            quest={quest}
                                            onRemove={removeQuest}
                                            onOpenVisualGuide={openVisualGuideDialog}
                                            onOpenVideoGuide={openVideoGuideDialog}
                                        />
                                    </motion.div>
                                ))}

                                <motion.div
                                    layout
                                    initial={{opacity: 0, scale: 0.8}}
                                    animate={{opacity: 1, scale: 1}}
                                    exit={{opacity: 0, scale: 0.8}}
                                    transition={{
                                        type: "spring",
                                        stiffness: 500,
                                        damping: 30,
                                        layout: {duration: 0.3},
                                    }}
                                    className="w-full"
                                >
                                    {selectedQuests.length == 0 && (isQuestDataLoading ? <QuestLoadingSlot/> : <EmptyQuestSlot/>)}
                                </motion.div>
                            </AnimatePresence>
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
