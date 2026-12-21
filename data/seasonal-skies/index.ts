import type {ConstellationFamily} from "../constellations"
import type {DayVisitor} from "../../lib/day-flight"
import {day} from "./days-of-feast-2026/day"
import {night} from "./days-of-feast-2026/night"

interface SeasonalSky {
    eventId: string
    day: readonly [DayVisitor, DayVisitor]
    night: readonly [ConstellationFamily, ConstellationFamily]
}

export const seasonalSkies: readonly SeasonalSky[] = [
    {eventId: "days-of-feast-2026", day, night},
]
