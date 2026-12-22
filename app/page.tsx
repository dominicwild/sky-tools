import QuestTracker from "@/components/QuestTracker";
import {getSkyHelperQuestDisplayData} from "@/server/redis";
import {createPageMetadata, siteDescription} from "@/lib/seo";
import {skyCalendarEntries} from "@/data/skyEvents";
import type {SeasonEntrySummary} from "@/components/SeasonCountdown";

export const metadata = createPageMetadata(
    "Sky Daily Quest Tracker",
    siteDescription,
    "/",
);

const seasonEntries: SeasonEntrySummary[] = skyCalendarEntries
    .filter((entry) => entry.kind === "season")
    .map((entry) => ({
        title: entry.title,
        startDay: entry.startDay,
        endDay: entry.endDay,
        icon: entry.icon,
    }));

export default async function Home() {
    const skyHelperQuestData = getSkyHelperQuestDisplayData();

    return (
        <main className="relative">
            <div className={"min-h-screen"}>
                <QuestTracker skyHelperQuestData={skyHelperQuestData} seasons={seasonEntries}/>
            </div>
        </main>
    )
}
