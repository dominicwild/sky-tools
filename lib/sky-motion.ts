export function starTravel(seconds: number): number {
    // Match the original 0.06 pixels per frame at 60 Hz on every display.
    return seconds * 3.6
}

export function createSkyMotion(startMs: number, reducedMotion: boolean) {
    let lastFrameMs = startMs
    let daySeconds = 0
    let nightSeconds = 0

    function resume(nowMs: number) {
        lastFrameMs = nowMs
    }

    function advance(nowMs: number, nightOpacity: number) {
        const elapsedMs = Math.max(nowMs - lastFrameMs, 0)
        lastFrameMs += elapsedMs
        const seconds = reducedMotion ? 0 : elapsedMs / 1000
        if (nightOpacity < 1) daySeconds += seconds
        if (nightOpacity > 0) nightSeconds += seconds

        return {daySeconds, nightSeconds}
    }

    function starX(startX: number, width: number, halfSize: number) {
        const span = width + 2 * halfSize
        return (startX + halfSize + starTravel(nightSeconds)) % span - halfSize
    }

    return {advance, resume, starX}
}
