"use client";

import {useEffect} from "react";
import {useRouter} from "next/navigation";
import {getCurrentSkyDay, type SkyDay} from "@/lib/sky-day";

export default function SkyDayRefresh({today}: {today: SkyDay}) {
    const router = useRouter();

    useEffect(() => {
        function checkDay() {
            if (document.visibilityState === "visible" && getCurrentSkyDay() > today) {
                router.refresh();
            }
        }

        checkDay();
        const interval = window.setInterval(checkDay, 60_000);
        document.addEventListener("visibilitychange", checkDay);
        return () => {
            window.clearInterval(interval);
            document.removeEventListener("visibilitychange", checkDay);
        };
    }, [today, router]);

    return null;
}
