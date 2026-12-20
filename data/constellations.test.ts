import {describe, expect, it} from "vitest"
import {constellationFamilies, createConstellationPicker} from "./constellations"

describe("night sky", () => {
    it("shows every subject before repeating, even when some have several drawings", () => {
        const next = createConstellationPicker()
        const subjects = new Map(constellationFamilies.flatMap(family =>
            Object.values(family).map(shape => [shape, family] as const),
        ))
        const cycle = () => constellationFamilies.map(() => subjects.get(next()))
        const first = cycle()
        const second = cycle()

        expect(new Set(first)).toEqual(new Set(constellationFamilies))
        expect(new Set(second)).toEqual(new Set(constellationFamilies))
        expect(first.at(-1)).not.toBe(second[0])
    })

    it("keeps every path on the drawing and connected to real stars", () => {
        for (const family of constellationFamilies) {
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
