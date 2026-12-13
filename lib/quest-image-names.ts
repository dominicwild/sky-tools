type QuestImages = {
    iconUrl: string | null
    visualGuideUrl: string | null
}

export function questImageFileNames(quests: QuestImages[]): string[] {
    return quests.flatMap((quest) => [quest.iconUrl, quest.visualGuideUrl].filter((fileName) => fileName !== null));
}

export function questVisualGuideFileNames(quests: Pick<QuestImages, "visualGuideUrl">[]): string[] {
    return quests
        .map((quest) => quest.visualGuideUrl)
        .filter((fileName): fileName is string => fileName !== null);
}
