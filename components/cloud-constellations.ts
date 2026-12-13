export interface ConstellationPoint {
    x: number
    y: number
    joint: boolean
}

export interface Constellation {
    points: readonly ConstellationPoint[]
    segments: readonly (readonly [number, number])[]
    scaleMin: number
    scaleMax: number
}

const CONSTELLATION_SCALE_MIN = 150
const CONSTELLATION_SCALE_MAX = 240
const CONSTELLATION_DETAIL_SCALE_MIN = 220
const CONSTELLATION_DETAIL_SCALE_MAX = 300
const CONSTELLATION_CRAB_PROPER_SCALE_MIN = 260
const CONSTELLATION_CRAB_PROPER_SCALE_MAX = 340

const crabConstellation: Constellation = {
    points: [
        {x: 0.02, y: 0.30, joint: true},
        {x: 0.16, y: 0.34, joint: false},
        {x: 0.30, y: 0.40, joint: false},
        {x: 0.38, y: 0.50, joint: false},
        {x: 0.50, y: 0.52, joint: true},
        {x: 0.62, y: 0.50, joint: false},
        {x: 0.70, y: 0.40, joint: false},
        {x: 0.84, y: 0.34, joint: false},
        {x: 0.98, y: 0.30, joint: true},
        {x: 0.36, y: 0.63, joint: false},
        {x: 0.28, y: 0.80, joint: true},
        {x: 0.44, y: 0.65, joint: false},
        {x: 0.40, y: 0.83, joint: true},
        {x: 0.64, y: 0.63, joint: false},
        {x: 0.72, y: 0.80, joint: true},
        {x: 0.56, y: 0.65, joint: false},
        {x: 0.60, y: 0.83, joint: true},
    ],
    segments: [
        [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8],
        [3, 9], [9, 10], [4, 11], [11, 12], [5, 13], [13, 14], [4, 15], [15, 16],
    ],
    scaleMin: CONSTELLATION_SCALE_MIN,
    scaleMax: CONSTELLATION_SCALE_MAX,
}

const mantaConstellation: Constellation = {
    points: [
        {x: 0.02, y: 0.42, joint: true},
        {x: 0.24, y: 0.30, joint: false},
        {x: 0.40, y: 0.22, joint: false},
        {x: 0.50, y: 0.20, joint: true},
        {x: 0.60, y: 0.22, joint: false},
        {x: 0.76, y: 0.30, joint: false},
        {x: 0.98, y: 0.42, joint: true},
        {x: 0.50, y: 0.44, joint: true},
        {x: 0.20, y: 0.52, joint: false},
        {x: 0.80, y: 0.52, joint: false},
        {x: 0.50, y: 0.62, joint: false},
        {x: 0.50, y: 0.96, joint: true},
    ],
    segments: [
        [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6],
        [0, 8], [8, 7], [7, 9], [9, 6], [3, 7], [7, 10], [10, 11],
    ],
    scaleMin: CONSTELLATION_SCALE_MIN,
    scaleMax: CONSTELLATION_SCALE_MAX,
}

const crabDetailedConstellation: Constellation = {
    points: [
        {x: 0.22, y: 0.48, joint: true},
        {x: 0.27, y: 0.36, joint: false},
        {x: 0.37, y: 0.31, joint: false},
        {x: 0.46, y: 0.33, joint: false},
        {x: 0.56, y: 0.30, joint: false},
        {x: 0.68, y: 0.34, joint: false},
        {x: 0.78, y: 0.46, joint: true},
        {x: 0.72, y: 0.60, joint: false},
        {x: 0.60, y: 0.65, joint: false},
        {x: 0.48, y: 0.66, joint: false},
        {x: 0.36, y: 0.64, joint: false},
        {x: 0.27, y: 0.58, joint: false},
        {x: 0.43, y: 0.44, joint: true},
        {x: 0.57, y: 0.44, joint: true},
        {x: 0.19, y: 0.26, joint: false},
        {x: 0.12, y: 0.17, joint: true},
        {x: 0.04, y: 0.14, joint: true},
        {x: 0.15, y: 0.09, joint: true},
        {x: 0.81, y: 0.26, joint: false},
        {x: 0.88, y: 0.17, joint: true},
        {x: 0.96, y: 0.14, joint: true},
        {x: 0.85, y: 0.09, joint: true},
        {x: 0.20, y: 0.72, joint: false},
        {x: 0.23, y: 0.83, joint: true},
        {x: 0.32, y: 0.76, joint: false},
        {x: 0.34, y: 0.87, joint: true},
        {x: 0.45, y: 0.82, joint: true},
        {x: 0.53, y: 0.82, joint: true},
        {x: 0.66, y: 0.76, joint: false},
        {x: 0.65, y: 0.87, joint: true},
        {x: 0.80, y: 0.72, joint: false},
        {x: 0.77, y: 0.83, joint: true},
    ],
    segments: [
        [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10], [10, 11], [11, 0],
        [1, 14], [14, 15], [15, 16], [15, 17],
        [5, 18], [18, 19], [19, 20], [19, 21],
        [11, 22], [22, 23], [10, 24], [24, 25], [9, 26], [9, 27],
        [8, 28], [28, 29], [7, 30], [30, 31],
    ],
    scaleMin: CONSTELLATION_DETAIL_SCALE_MIN,
    scaleMax: CONSTELLATION_DETAIL_SCALE_MAX,
}

const mantaDetailedConstellation: Constellation = {
    points: [
        {x: 0.465, y: 0.13, joint: false},
        {x: 0.535, y: 0.13, joint: false},
        {x: 0.45, y: 0.02, joint: true},
        {x: 0.55, y: 0.02, joint: true},
        {x: 0.34, y: 0.16, joint: false},
        {x: 0.18, y: 0.23, joint: false},
        {x: 0.02, y: 0.33, joint: true},
        {x: 0.66, y: 0.16, joint: false},
        {x: 0.82, y: 0.23, joint: false},
        {x: 0.98, y: 0.33, joint: true},
        {x: 0.16, y: 0.40, joint: false},
        {x: 0.28, y: 0.37, joint: false},
        {x: 0.40, y: 0.46, joint: false},
        {x: 0.50, y: 0.50, joint: false},
        {x: 0.84, y: 0.40, joint: false},
        {x: 0.72, y: 0.37, joint: false},
        {x: 0.60, y: 0.46, joint: false},
        {x: 0.50, y: 0.64, joint: false},
        {x: 0.50, y: 0.78, joint: false},
        {x: 0.50, y: 0.88, joint: false},
        {x: 0.46, y: 0.92, joint: false},
        {x: 0.50, y: 0.975, joint: true},
        {x: 0.54, y: 0.92, joint: false},
    ],
    segments: [
        [2, 0], [3, 1], [0, 1],
        [0, 4], [4, 5], [5, 6],
        [1, 7], [7, 8], [8, 9],
        [6, 10], [10, 11], [11, 12], [12, 13],
        [9, 14], [14, 15], [15, 16], [16, 13],
        [0, 13], [1, 13],
        [13, 17], [17, 18], [18, 19],
        [19, 20], [20, 21], [21, 22], [22, 19],
    ],
    scaleMin: CONSTELLATION_DETAIL_SCALE_MIN,
    scaleMax: CONSTELLATION_DETAIL_SCALE_MAX,
}

const crabRockConstellation: Constellation = {
    points: [
        {x: 0.10, y: 0.34, joint: false},
        {x: 0.24, y: 0.26, joint: false},
        {x: 0.33, y: 0.08, joint: true},
        {x: 0.47, y: 0.24, joint: false},
        {x: 0.61, y: 0.08, joint: true},
        {x: 0.70, y: 0.26, joint: false},
        {x: 0.90, y: 0.34, joint: false},
        {x: 0.96, y: 0.48, joint: false},
        {x: 0.82, y: 0.60, joint: false},
        {x: 0.60, y: 0.67, joint: false},
        {x: 0.40, y: 0.67, joint: false},
        {x: 0.18, y: 0.60, joint: false},
        {x: 0.04, y: 0.48, joint: false},
        {x: 0.40, y: 0.46, joint: true},
        {x: 0.60, y: 0.46, joint: true},
        {x: 0.90, y: 0.74, joint: false},
        {x: 0.97, y: 0.85, joint: false},
        {x: 0.68, y: 0.80, joint: false},
        {x: 0.72, y: 0.90, joint: false},
        {x: 0.32, y: 0.80, joint: false},
        {x: 0.28, y: 0.90, joint: false},
        {x: 0.10, y: 0.74, joint: false},
        {x: 0.03, y: 0.85, joint: false},
    ],
    segments: [
        [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10], [10, 11], [11, 12], [12, 0],
        [8, 15], [15, 16],
        [9, 17], [17, 18],
        [10, 19], [19, 20],
        [11, 21], [21, 22],
    ],
    scaleMin: CONSTELLATION_DETAIL_SCALE_MIN,
    scaleMax: CONSTELLATION_DETAIL_SCALE_MAX,
}

const crabProperConstellation: Constellation = {
    points: [
        {x: 0.14, y: 0.50, joint: false},
        {x: 0.10, y: 0.42, joint: false},
        {x: 0.20, y: 0.35, joint: false},
        {x: 0.28, y: 0.38, joint: false},
        {x: 0.34, y: 0.33, joint: false},
        {x: 0.45, y: 0.35, joint: false},
        {x: 0.55, y: 0.32, joint: false},
        {x: 0.68, y: 0.35, joint: false},
        {x: 0.78, y: 0.33, joint: false},
        {x: 0.86, y: 0.39, joint: false},
        {x: 0.91, y: 0.47, joint: false},
        {x: 0.86, y: 0.57, joint: false},
        {x: 0.72, y: 0.63, joint: false},
        {x: 0.57, y: 0.66, joint: false},
        {x: 0.43, y: 0.66, joint: false},
        {x: 0.28, y: 0.62, joint: false},
        {x: 0.18, y: 0.57, joint: false},
        {x: 0.46, y: 0.60, joint: true},
        {x: 0.54, y: 0.60, joint: true},
        {x: 0.48, y: 0.46, joint: false},
        {x: 0.30, y: 0.50, joint: false},
        {x: 0.70, y: 0.51, joint: false},
        {x: 0.04, y: 0.56, joint: false},
        {x: 0.02, y: 0.69, joint: true},
        {x: 0.10, y: 0.70, joint: false},
        {x: 0.12, y: 0.82, joint: true},
        {x: 0.23, y: 0.74, joint: false},
        {x: 0.27, y: 0.84, joint: true},
        {x: 0.99, y: 0.54, joint: false},
        {x: 0.97, y: 0.67, joint: true},
        {x: 0.94, y: 0.70, joint: false},
        {x: 0.91, y: 0.82, joint: true},
        {x: 0.79, y: 0.74, joint: false},
        {x: 0.75, y: 0.84, joint: true},
        {x: 0.24, y: 0.33, joint: false},
        {x: 0.73, y: 0.32, joint: false},
        {x: 0.65, y: 0.65, joint: false},
        {x: 0.23, y: 0.60, joint: false},
    ],
    segments: [
        [0, 1], [1, 2], [2, 34], [34, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 35], [35, 8],
        [8, 9], [9, 10], [10, 11], [11, 12], [12, 36], [36, 13], [13, 14], [14, 15], [15, 37], [37, 16], [16, 0],
        [2, 20], [4, 20], [34, 20], [20, 19], [19, 21], [7, 21], [9, 21], [35, 21], [5, 19], [6, 19],
        [20, 16], [21, 11],
        [0, 22], [22, 23], [16, 24], [24, 25], [15, 26], [26, 27],
        [10, 28], [28, 29], [11, 30], [30, 31], [12, 32], [32, 33],
    ],
    scaleMin: CONSTELLATION_CRAB_PROPER_SCALE_MIN,
    scaleMax: CONSTELLATION_CRAB_PROPER_SCALE_MAX,
}

export const constellationShapes: readonly Constellation[] = [
    crabConstellation,
    mantaConstellation,
    crabDetailedConstellation,
    mantaDetailedConstellation,
    crabRockConstellation,
    crabProperConstellation,
]

export function getNamedConstellation(name: string): Constellation {
    const named: Record<string, Constellation> = {
        crab: crabConstellation,
        manta: mantaConstellation,
        "crab-detailed": crabDetailedConstellation,
        "manta-detailed": mantaDetailedConstellation,
        "crab-rock": crabRockConstellation,
        "crab-proper": crabProperConstellation,
    }

    return named[name] ?? constellationShapes[Math.floor(Math.random() * constellationShapes.length)] ?? crabConstellation
}
