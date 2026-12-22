import {type Constellation, constellationFamilies} from "@/data/constellations";
import {seasonalSkies} from "@/data/seasonal-skies";
import {skyCalendarEntries} from "@/data/skyEvents";
import {type DayFlight, type DayVisitor, dayVisitors, drawDayFlight, FLIGHT_SECONDS} from "@/lib/day-flight";
import {createSkyPickers} from "@/lib/sky-rotation";
import type {SkyDay} from "@/lib/sky-day";

export type {Constellation, DayFlight, DayVisitor};
export {drawDayFlight, FLIGHT_SECONDS};

export function createSkyVisitRuntime(skyDay: SkyDay) {
    const pickers = createSkyPickers(skyCalendarEntries);

    const readPreview = (): {constellation?: Constellation; flight?: DayVisitor} => {
        if (process.env.NODE_ENV !== "development") {
            return {};
        }

        const params = new URLSearchParams(window.location.search);
        const requested = params.get("constellation");
        const families = [...constellationFamilies, ...seasonalSkies.flatMap(sky => sky.night)];
        const shapes = new Map(families.flatMap(family => Object.entries(family)));
        const visitors = [...dayVisitors, ...seasonalSkies.flatMap(sky => sky.day)];
        const day = params.get("day");
        return {
            constellation: requested === null ? undefined : shapes.get(requested) ?? pickers.constellation(skyDay),
            flight: visitors.find(visitor => visitor.name === day),
        };
    };

    return {
        pickers,
        preview: readPreview(),
    };
}
