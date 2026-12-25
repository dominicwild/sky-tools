import QuestTracker from "@/components/QuestTracker";
import {CloudEffect} from "@/components/CloudEffect";
import {getSkyHelperQuestDisplayData} from "@/server/redis";
import {createPageMetadata, siteDescription} from "@/lib/seo";
import {getCurrentSkyDay} from "@/lib/sky-day";
import SkyDayRefresh from "@/components/SkyDayRefresh";

export const metadata = createPageMetadata(
    "Sky Daily Quest Tracker",
    siteDescription,
    "/",
);

export default async function Home() {
    const today = getCurrentSkyDay();
    const skyHelperQuestData = getSkyHelperQuestDisplayData();

    return (
        <main className="relative">
            <SkyDayRefresh today={today}/>
            <div className="fixed inset-0 pointer-events-none">
                <CloudEffect/>
            </div>

            <div className={"min-h-screen"}>
                <QuestTracker key={today} skyHelperQuestData={skyHelperQuestData}/>
            </div>
        </main>
    )
}
