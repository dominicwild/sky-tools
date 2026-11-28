type QuestImages = {
    iconUrl: string | null
    visualGuideUrl: string | null
}

export function questImageFileNames(quests: QuestImages[]): string[] {
    return quests.flatMap((quest) => [quest.iconUrl, quest.visualGuideUrl].filter((fileName) => fileName !== null));
}
