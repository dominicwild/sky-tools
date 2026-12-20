import {describe, expect, it} from "vitest"
import {createSkyMotion} from "./sky-motion"

describe("sky motion", () => {
    it.each([6, 30, 60, 120, 144])("keeps the original star speed at %i frames per second", hz => {
        const sky = createSkyMotion(0, false)
        for (let frame = 1; frame <= 10 * hz; frame++) {
            sky.advance(frame * 1000 / hz, 1)
        }

        expect(sky.starX(100, 390, 5)).toBeCloseTo(136)
    })

    it("excludes the time spent in a hidden tab without losing slow frames", () => {
        const sky = createSkyMotion(0, false)
        sky.advance(250, 1)
        sky.resume(60_250)
        const frame = sky.advance(60_500, 1)

        expect(sky.starX(100, 390, 5)).toBeCloseTo(101.8)
        expect(frame.nightSeconds).toBe(0.5)
    })

    it("lets the whole star leave on the right before reappearing on the left", () => {
        const sky = createSkyMotion(0, false)
        sky.advance(1000, 1)
        expect(sky.starX(389, 390, 5)).toBeGreaterThan(390)

        sky.advance(2000, 1)
        expect(sky.starX(389, 390, 5)).toBeCloseTo(-3.8)
    })

    it("resumes the night sky where it left off after switching to daylight", () => {
        const sky = createSkyMotion(0, false)
        sky.advance(50, 1)
        const position = sky.starX(200, 1440, 92)

        sky.advance(100, 0)
        expect(sky.starX(200, 1440, 92)).toBe(position)
        sky.advance(150, 0.5)
        expect(sky.starX(200, 1440, 92)).toBeGreaterThan(position)
    })

    it("keeps both skies still when reduced motion is enabled", () => {
        const sky = createSkyMotion(0, true)
        const frame = sky.advance(70, 0.5)

        expect(sky.starX(100, 390, 5)).toBe(100)
        expect(frame.daySeconds).toBe(0)
        expect(frame.nightSeconds).toBe(0)
    })
})
