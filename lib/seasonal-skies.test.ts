import {afterEach, describe, expect, it, vi} from "vitest"
import {constellationFamilies} from "../data/constellations"
import {seasonalSkies} from "../data/seasonal-skies"
import {skyCalendarEntries} from "../data/skyEvents"
import {dayVisitors} from "./day-flight"
import {isSkyCelebration, liveSkies, missingSkies} from "./seasonal-skies"
import {addSkyDays, getCurrentSkyDay} from "./sky-day"
import {createSkyPickers} from "./sky-rotation"

function entry(id: string) {
    const match = skyCalendarEntries.find(event => event.id === id)
    if (!match) throw new Error(`Missing calendar entry ${id}`)
    return match
}

const feast = entry("days-of-feast-2026")
const returnVisit = {...feast, id: "days-of-feast-2099", startDay: "2099-12-20", endDay: "2100-01-09"}

afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
})

describe("seasonal skies", () => {
    it("keeps editions distinct and every drawing available by its own preview name", () => {
        const ids = seasonalSkies.map(sky => sky.eventId)
        expect(new Set(ids).size).toBe(ids.length)
        for (const {eventId, night} of seasonalSkies) {
            expect(isSkyCelebration(entry(eventId)), eventId).toBe(true)
            for (const family of night) expect(Object.keys(family)).toHaveLength(1)
        }
        for (const event of skyCalendarEntries.filter(isSkyCelebration)) {
            expect(event.id).toMatch(/^[a-z0-9-]+-\d{4}$/)
            expect(event.id.endsWith(event.startDay.slice(0, 4))).toBe(true)
        }
        const day = [...dayVisitors, ...seasonalSkies.flatMap(sky => sky.day)].map(visitor => visitor.name)
        const night = [...constellationFamilies, ...seasonalSkies.flatMap(sky => sky.night)].flatMap(Object.keys)
        expect(new Set(day).size).toBe(day.length)
        expect(new Set(night).size).toBe(night.length)
    })

    it.each([
        ["2026-12-18T07:59:59Z", false],
        ["2026-12-18T08:00:00Z", true],
        ["2027-01-08T07:59:59Z", true],
        ["2027-01-08T08:00:00Z", false],
    ])("uses the Pacific reset at %s", (time, visible) => {
        vi.useFakeTimers({now: new Date(time)})
        const originalDates = {...feast, startDay: "2026-12-18", endDay: "2027-01-07"}
        const live = liveSkies([originalDates], getCurrentSkyDay())
        expect(live.some(sky => sky.eventId === feast.id)).toBe(visible)
    })

    it("returns only for another confirmed edition, even if its dates change", () => {
        const day = "2099-12-21"
        expect(liveSkies([feast], day)).toEqual([])
        expect(liveSkies([{...returnVisit, confidence: "expected"}], day)).toEqual([])
        expect(liveSkies([{...returnVisit, id: "days-of-mischief-2099"}], day)).toEqual([])
        expect(liveSkies([returnVisit], day).map(sky => sky.eventId)).toContain(feast.id)
        expect(liveSkies([returnVisit], "2099-12-19")).toEqual([])
    })

    it("commissions a fresh set for each return and new season, with time to prepare and retry", () => {
        const season = {
            ...entry("season-of-pearl-2026"), id: "season-of-test-2099",
            startDay: "2099-12-18", endDay: "2100-02-01",
        }
        const calendar = [season, returnVisit]
        expect(missingSkies(calendar, "2099-12-05")).toEqual([season])
        expect(missingSkies(calendar, "2099-12-06")).toEqual(calendar)
        expect(missingSkies(calendar, "2100-01-09")).toEqual(calendar)
        expect(missingSkies(calendar, "2100-01-10")).toEqual([season])
        expect(missingSkies([feast, entry("season-of-pearl-2026")], "2026-12-21")).toEqual([])
    })

    it("skips spirit visits, bonuses, short celebrations and unconfirmed announcements", () => {
        const excluded = [
            entry("travelling-spirit-greeting-shaman-2026-07"),
            entry("returning-spirits-dreams-performance-2026-11"),
            entry("radiance-event-2026-12"),
            entry("days-of-giving-2026"),
        ].map(event => ({...event, startDay: returnVisit.startDay, endDay: returnVisit.endDay, confidence: "confirmed" as const}))
        const week = {...returnVisit, endDay: "2099-12-26"}
        expect(missingSkies([
            ...excluded,
            {...returnVisit, confidence: "expected"},
            {...returnVisit, endDay: "2099-12-25"},
            week,
        ], returnVisit.startDay)).toEqual([week])
    })

    it("gives each festive subject 20% more weight, with even turns within each group", () => {
        const sky = createSkyPickers([feast])
        const random = vi.spyOn(Math, "random")
        const day = dayVisitors.map(() => 0)
        const night = constellationFamilies.map(() => 0)
        const samples = 2_000
        for (let i = 0; i < samples; i++) {
            random.mockReturnValue((i + 0.5) / samples)
            const visitor = sky.visitor("2026-12-21")
            const shape = sky.constellation("2026-12-21")
            const d = dayVisitors.indexOf(visitor)
            const n = constellationFamilies.findIndex(family => Object.values(family).includes(shape))
            if (d >= 0) day[d]++
            if (n >= 0) night[n]++
        }
        for (const counts of [day, night]) {
            const ordinary = counts.reduce((sum, count) => sum + count, 0)
            expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1)
            expect(((samples - ordinary) / 2) / (ordinary / counts.length)).toBeCloseTo(1.2, 2)
        }
    })

    it("rotates both festive pairs and drops them immediately on the next pick after reset", () => {
        vi.spyOn(Math, "random").mockReturnValue(0)
        const sky = createSkyPickers([feast])
        const [edition] = liveSkies([feast], feast.endDay)
        const after = addSkyDays(feast.endDay, 1)
        const day = () => sky.visitor(feast.endDay)
        const night = () => sky.constellation(feast.endDay)
        expect(new Set([day(), day()])).toEqual(new Set(edition.day))
        expect(new Set([night(), night()])).toEqual(new Set(edition.night.flatMap(Object.values)))
        expect(dayVisitors).toContain(sky.visitor(after))
        expect(constellationFamilies.flatMap(Object.values)).toContain(sky.constellation(after))
    })
})
