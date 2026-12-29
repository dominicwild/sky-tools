import type {Quest} from "./quest-types";

export const MAX_SELECTED_QUESTS = 4;

export function isQuestSelected(quest: Quest, selectedQuests: Quest[]) {
    return selectedQuests.some((selectedQuest) => {
        if (quest.id !== undefined && selectedQuest.id !== undefined) {
            return quest.id === selectedQuest.id;
        }

        return selectedQuest.questName === quest.questName && selectedQuest.type === quest.type;
    });
}

export function canSelectQuest(quest: Quest, selectedQuests: Quest[]) {
    return selectedQuests.length < MAX_SELECTED_QUESTS && !isQuestSelected(quest, selectedQuests);
}
