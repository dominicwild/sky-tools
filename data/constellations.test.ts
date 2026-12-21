import {describe, expect, it} from "vitest"
import {constellationFamilies} from "./constellations"
import {seasonalSkies} from "./seasonal-skies"
import {createSkyPickers} from "../lib/sky-rotation"

describe("night sky", () => {
    it("shows every subject before repeating, even when some have several drawings", () => {
        const {constellation} = createSkyPickers([])
        const subjects = new Map(constellationFamilies.flatMap(family =>
            Object.values(family).map(shape => [shape, family] as const),
        ))
        const cycle = () => constellationFamilies.map(() => subjects.get(constellation("2026-12-17")))
        const first = cycle()
        const second = cycle()

        expect(new Set(first)).toEqual(new Set(constellationFamilies))
        expect(new Set(second)).toEqual(new Set(constellationFamilies))
        expect(first.at(-1)).not.toBe(second[0])
    })

    it("keeps every path on the drawing and connected to real stars", () => {
        for (const family of [...constellationFamilies, ...seasonalSkies.flatMap(sky => sky.night)]) {
            for (const [name, {points, paths}] of Object.entries(family)) {
                for (const [x, y] of points) {
                    expect(x >= 0 && x <= 1 && y >= 0 && y <= 1, name).toBe(true)
                }
                for (const index of paths.flat()) {
                    expect(points[index], name).toBeDefined()
                }
            }
        }
    })
})
