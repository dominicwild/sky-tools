import {constellationFamilies} from "../data/constellations"
import type {SkyCalendarEntry} from "../data/skyEvents"
import {dayVisitors} from "./day-flight"
import {liveSkies} from "./seasonal-skies"
import type {SkyDay} from "./sky-day"

function pick<T>(choices: readonly T[]): T {
    return choices[Math.floor(Math.random() * choices.length)]
}

function createCycle<T>() {
    const seen = new Set<T>()
    let previous: T | undefined

    return (subjects: readonly T[]) => {
        if (subjects.every(subject => seen.has(subject))) seen.clear()
        const next = pick(subjects.filter(subject => subject !== previous && !seen.has(subject)))
        seen.add(next)
        previous = next
        return next
    }
}

function createSkyRotation<T>(ordinary: readonly T[]) {
    const nextOrdinary = createCycle<T>()
    const nextSeasonal = createCycle<T>()

    return (seasonal: readonly T[]) => {
        const weight = seasonal.length * 1.2
        if (weight > 0 && Math.random() < weight / (ordinary.length + weight)) {
            return nextSeasonal(seasonal)
        }
        return nextOrdinary(ordinary)
    }
}

export function createSkyPickers(entries: readonly SkyCalendarEntry[]) {
    const nextFamily = createSkyRotation(constellationFamilies)
    const nextVisitor = createSkyRotation(dayVisitors)

    return {
        constellation(today: SkyDay) {
            const family = nextFamily(liveSkies(entries, today).flatMap(sky => sky.night))
            return pick(Object.values(family))
        },
        visitor(today: SkyDay) {
            return nextVisitor(liveSkies(entries, today).flatMap(sky => sky.day))
        },
    }
}
