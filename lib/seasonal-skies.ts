import {seasonalSkies} from "../data/seasonal-skies"
import type {SkyCalendarEntry} from "../data/skyEvents"
import {getEntryDuration, getEntryTiming} from "./sky-calendar"
import {addSkyDays, type SkyDay} from "./sky-day"

export function isSkyCelebration(entry: SkyCalendarEntry) {
    if (entry.confidence !== "confirmed") return false
    if (entry.kind === "season") return true
    return entry.kind === "event" && entry.category === "festival" && getEntryDuration(entry) >= 7
}

export function missingSkies(entries: readonly SkyCalendarEntry[], today: SkyDay) {
    const lookAhead = addSkyDays(today, 14)
    // Start with Feast. Older seasons already in progress at launch do not need a backfill.
    return entries.filter(entry =>
        isSkyCelebration(entry) &&
        entry.startDay >= "2026-12-18" && entry.startDay <= lookAhead && entry.endDay >= today &&
        !seasonalSkies.some(sky => sky.eventId === entry.id),
    )
}

function series(id: string) {
    return id.replace(/-\d{4}$/, "")
}

export function liveSkies(entries: readonly SkyCalendarEntry[], today: SkyDay) {
    const live = entries.filter(entry => isSkyCelebration(entry) && getEntryTiming(entry, today).state === "live")
    // A calendar id ends in its start year. Each return includes all drawings made up to that edition.
    return seasonalSkies.filter(({eventId}) =>
        live.some(({id}) => series(id) === series(eventId) && id >= eventId),
    )
}
