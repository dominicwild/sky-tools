export type Quest = {
    id?: number
    type: string
    realm: string
    questName: string
    gameQuestId?: string
    iconUrl: string
    visualGuideUrl: string | null
    videoGuideUrl: string | null
}

export type DailyQuest = Quest & {
    meetUpLine: string | null
}

export type GuideMedia = Pick<Quest, "questName" | "visualGuideUrl" | "videoGuideUrl">
