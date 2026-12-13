import QuestTracker from "@/components/QuestTracker";
import SeasonCountdown from "@/components/SeasonCountdown";
import {getSkyHelperQuestDisplayData} from "@/server/redis";
import {createPageMetadata, siteDescription} from "@/lib/seo";

export const metadata = createPageMetadata(
    "Sky Daily Quest Tracker",
    siteDescription,
    "/",
);

export default async function Home() {
    const skyHelperQuestData = getSkyHelperQuestDisplayData();

    return (
        <main className="relative">
            <div className={"min-h-screen"}>
                <QuestTracker
                    skyHelperQuestData={skyHelperQuestData}
                    seasonCountdown={<SeasonCountdown />}
                />
            </div>
        </main>
    )
}
