import QuestTracker from "@/components/QuestTracker";
import {CloudEffect} from "@/components/CloudEffect";
import {getSkyHelperQuestDisplayData, incrementQuest} from "@/server/redis";
import {createPageMetadata, siteDescription} from "@/lib/seo";

export const metadata = createPageMetadata(
    "Sky Daily Quest Tracker",
    siteDescription,
    "/",
);

export default async function Home() {
    const skyHelperQuestData = getSkyHelperQuestDisplayData();
    const pageId = crypto.randomUUID();

    async function selectQuestAction(id: number) {
        "use server";
        await incrementQuest(id, pageId);
    }

    return (
        <main className="relative">
            <div className="fixed inset-0 pointer-events-none">
                <CloudEffect/>
            </div>

            <div className={"min-h-screen"}>
                <QuestTracker skyHelperQuestData={skyHelperQuestData} selectQuestAction={selectQuestAction}/>
            </div>
        </main>
    )
}
