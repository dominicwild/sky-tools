"use client"

import { Search, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { motion, AnimatePresence, type Variants } from "motion/react"
import {ChangeEvent, useEffect, useState} from "react"
import { questsData } from "@/data/questData"
import {Input} from "@/components/ui/input";
import {Card, CardContent} from "@/components/ui/card";
import {getImageUrl} from "@/util/helper";
import type {Quest} from "@/lib/quest-types";
import {canSelectQuest, isQuestSelected} from "@/lib/quest-selection";
import {getHighlightParts} from "@/lib/quest-search";
import {cn} from "@/lib/utils";

interface QuestSearchProps {
    searchQuery: string
    setSearchQuery: (query: string) => void
    filteredQuests: Quest[]
    addQuest: (quest: Quest) => void
    selectedQuests: Quest[]
}

export default function QuestSearch({
                                        searchQuery,
                                        setSearchQuery,
                                        filteredQuests,
                                        addQuest,
                                        selectedQuests,
                                    }: Readonly<QuestSearchProps>) {
    const [isFocused, setIsFocused] = useState(false)

    const displayQuests = searchQuery.trim() === "" && isFocused ? questsData.slice(0, 8) : filteredQuests
    const hasNoResults = displayQuests.length === 0

    const searchResultsVariants: Variants = {
        hidden: {
            opacity: 0,
            y: -10,
            transition: {
                duration: 0.2,
                ease: "easeOut",
            },
        },
        visible: {
            opacity: 1,
            y: 0,
            transition: {
                duration: 0.3,
                ease: "easeOut",
            },
        },
        exit: {
            opacity: 0,
            y: -10,
            transition: {
                duration: 0.2,
                ease: "easeIn",
            },
        },
    }

    const highlightMatch = (text: string, query: string) => (
        <>
            {getHighlightParts(text, query).map((part, i) =>
                part.isMatch ? (
                    <span key={i} className="font-bold bg-blue-200 text-blue-700">
                        {part.text}
                    </span>
                ) : (
                    <span key={i}>{part.text}</span>
                ),
            )}
        </>
    )

    // Handle click outside to close dropdown
    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            const target = e.target as HTMLElement
            const searchContainer = document.getElementById("search-container")
            if (isFocused && searchContainer && !searchContainer.contains(target)) {
                setIsFocused(false)
            }
        }

        document.addEventListener("mousedown", handleClickOutside)
        return () => document.removeEventListener("mousedown", handleClickOutside)
    }, [isFocused])

    return (
        <div id="search-container" className={cn(
            "relative w-full max-w-2xl mb-12 transition-all duration-300 z-30",
            isFocused && hasNoResults && "mb-[116px]",
        )}>
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="relative">
                <div className="absolute inset-0 bg-white/20 rounded-full blur-xl"></div>
                <div className="relative">
                    <Search className="pointer-events-none absolute left-4 top-1/2 z-10 h-5 w-5 -translate-y-1/2 text-white/70" />
                    <Input
                        id="quest-search"
                        type="text"
                        placeholder="Search for quests..."
                        className="theme-surface bg-blue-700/70 backdrop-blur-md !text-xl pl-12 pr-14 py-8 !ring-[#003C78] border-none shadow-lg rounded-full text-white placeholder:text-white/60"
                        value={searchQuery}
                        onChange={(e: ChangeEvent<HTMLInputElement>) => setSearchQuery(e.target.value)}
                        onFocus={() => setIsFocused(true)}
                        autoComplete="off"
                    />
                    {searchQuery && (
                        <button
                            type="button"
                            aria-label="Clear search"
                            className="absolute right-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center text-white/70 hover:text-white cursor-pointer"
                            onClick={() => setSearchQuery("")}
                        >
                            <X className="h-5 w-5" />
                        </button>
                    )}
                </div>

                <AnimatePresence>
                    {isFocused && (
                        <motion.div
                            className="absolute z-30 mt-3 w-full"
                            initial="hidden"
                            animate="visible"
                            exit="exit"
                            variants={searchResultsVariants}
                        >
                            <Card className={cn(
                                "bg-sky-600/90 backdrop-blur-md border-none shadow-xl overflow-hidden rounded-2xl",
                                hasNoResults && "quest-search-empty rounded-3xl",
                            )}>
                                <CardContent className={cn("p-2", hasNoResults && "p-0")}>
                                    {hasNoResults && (
                                        <div role="status" className="relative flex h-[84px] items-center justify-center text-[15px] font-medium text-white">
                                            <span aria-hidden="true" className="absolute left-[15%] top-4 font-serif text-[15px] leading-none text-[#ffefcb]">✦</span>
                                            <p className="relative pb-0.5">No quest found.</p>
                                            <span aria-hidden="true" className="absolute right-[17%] top-6 font-serif text-[9px] leading-none text-[#ffefcb]/65">✦</span>
                                        </div>
                                    )}
                                    <div className="space-y-1">
                                        {displayQuests.map((quest, index) => {
                                            const isAlreadySelected = isQuestSelected(quest, selectedQuests)
                                            const isSelectable = canSelectQuest(quest, selectedQuests)

                                            return (
                                                <motion.div
                                                    key={quest.id ?? quest.questName}
                                                    initial={{ opacity: 0, y: 10 }}
                                                    animate={{
                                                        opacity: 1,
                                                        y: 0,
                                                        transition: { delay: index * 0.05 },
                                                    }}
                                                    className={cn(
                                                        "flex items-center justify-between p-3 rounded-xl transition-colors",
                                                        isSelectable && "hover:bg-sky-500/80 cursor-pointer",
                                                    )}
                                                    onPointerDown={isSelectable ? () => addQuest(quest) : undefined}
                                                >
                                                    <div className="flex items-center gap-3 flex-1">
                                                        {quest.iconUrl && (
                                                            <img
                                                                src={getImageUrl(quest.iconUrl)}
                                                                alt={`${quest.questName} quest icon`}
                                                                className="w-5 h-5"
                                                                onError={(e) => {
                                                                    ;(e.target as HTMLImageElement).src = "/oh-no.png"
                                                                }}
                                                            />
                                                        )}
                                                        <div className="flex-1">
                                                            <p className="text-sm font-medium text-white">
                                                                {highlightMatch(quest.questName, searchQuery)}
                                                            </p>
                                                            <p className="text-xs text-white/70">{highlightMatch(quest.realm, searchQuery)}</p>
                                                        </div>
                                                        <Button
                                                            variant="ghost"
                                                            size="sm"
                                                            className="text-white/80 hover:text-white hover:bg-white/20 ml-2 cursor-pointer"
                                                            onPointerDown={(event) => {
                                                                event.preventDefault()
                                                                event.stopPropagation()
                                                                if (isSelectable) {
                                                                    addQuest(quest)
                                                                }
                                                            }}
                                                            disabled={!isSelectable}
                                                        >
                                                            {isAlreadySelected ? "Added" : "Add"}
                                                        </Button>
                                                    </div>
                                                </motion.div>
                                            )
                                        })}
                                    </div>
                                </CardContent>
                            </Card>
                        </motion.div>
                    )}
                </AnimatePresence>
            </motion.div>
        </div>
    )
}
