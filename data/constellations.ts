import {createSkyRotation, pick} from "../lib/sky-rotation"

export interface Constellation {
    points: readonly (readonly [x: number, y: number, bright?: true])[]
    paths: readonly (readonly [number, number, ...number[]])[]
    scaleMin: number
    scaleMax: number
}

const CONSTELLATION_SCALE_MIN = 150
const CONSTELLATION_SCALE_MAX = 240
const CONSTELLATION_DETAIL_SCALE_MIN = 220
const CONSTELLATION_DETAIL_SCALE_MAX = 300
const CONSTELLATION_CRAB_PROPER_SCALE_MIN = 260
const CONSTELLATION_CRAB_PROPER_SCALE_MAX = 340

const crab: Constellation = {
    points: [
        [0.02, 0.30, true], [0.16, 0.34], [0.30, 0.40], [0.38, 0.50],
        [0.50, 0.52, true], [0.62, 0.50], [0.70, 0.40], [0.84, 0.34],
        [0.98, 0.30, true], [0.36, 0.63], [0.28, 0.80, true], [0.44, 0.65],
        [0.40, 0.83, true], [0.64, 0.63], [0.72, 0.80, true], [0.56, 0.65],
        [0.60, 0.83, true],
    ],
    paths: [
        [0, 1, 2, 3, 4, 5, 6, 7, 8],
        [3, 9, 10],
        [4, 11, 12],
        [5, 13, 14],
        [4, 15, 16],
    ],
    scaleMin: CONSTELLATION_SCALE_MIN,
    scaleMax: CONSTELLATION_SCALE_MAX,
}

const manta: Constellation = {
    points: [
        [0.02, 0.42, true], [0.24, 0.30], [0.40, 0.22], [0.50, 0.20, true],
        [0.60, 0.22], [0.76, 0.30], [0.98, 0.42, true], [0.50, 0.44, true],
        [0.20, 0.52], [0.80, 0.52], [0.50, 0.62], [0.50, 0.96, true],
    ],
    paths: [
        [0, 1, 2, 3, 4, 5, 6],
        [0, 8, 7, 9, 6],
        [3, 7, 10, 11],
    ],
    scaleMin: CONSTELLATION_SCALE_MIN,
    scaleMax: CONSTELLATION_SCALE_MAX,
}

const crabDetailed: Constellation = {
    points: [
        [0.22, 0.48, true], [0.27, 0.36], [0.37, 0.31], [0.46, 0.33],
        [0.56, 0.30], [0.68, 0.34], [0.78, 0.46, true], [0.72, 0.60],
        [0.60, 0.65], [0.48, 0.66], [0.36, 0.64], [0.27, 0.58],
        [0.43, 0.44, true], [0.57, 0.44, true], [0.19, 0.26], [0.12, 0.17, true],
        [0.04, 0.14, true], [0.15, 0.09, true], [0.81, 0.26], [0.88, 0.17, true],
        [0.96, 0.14, true], [0.85, 0.09, true], [0.20, 0.72], [0.23, 0.83, true],
        [0.32, 0.76], [0.34, 0.87, true], [0.45, 0.82, true], [0.53, 0.82, true],
        [0.66, 0.76], [0.65, 0.87, true], [0.80, 0.72], [0.77, 0.83, true],
    ],
    paths: [
        [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0],
        [1, 14, 15, 16],
        [15, 17],
        [5, 18, 19, 20],
        [19, 21],
        [11, 22, 23],
        [10, 24, 25],
        [9, 26],
        [9, 27],
        [8, 28, 29],
        [7, 30, 31],
    ],
    scaleMin: CONSTELLATION_DETAIL_SCALE_MIN,
    scaleMax: CONSTELLATION_DETAIL_SCALE_MAX,
}

const mantaDetailed: Constellation = {
    points: [
        [0.465, 0.13], [0.535, 0.13], [0.45, 0.02, true], [0.55, 0.02, true],
        [0.34, 0.16], [0.18, 0.23], [0.02, 0.33, true], [0.66, 0.16],
        [0.82, 0.23], [0.98, 0.33, true], [0.16, 0.40], [0.28, 0.37],
        [0.40, 0.46], [0.50, 0.50], [0.84, 0.40], [0.72, 0.37],
        [0.60, 0.46], [0.50, 0.64], [0.50, 0.78], [0.50, 0.88],
        [0.46, 0.92], [0.50, 0.975, true], [0.54, 0.92],
    ],
    paths: [
        [2, 0],
        [3, 1],
        [0, 1],
        [0, 4, 5, 6],
        [1, 7, 8, 9],
        [6, 10, 11, 12, 13],
        [9, 14, 15, 16, 13],
        [0, 13],
        [1, 13, 17, 18, 19, 20, 21, 22, 19],
    ],
    scaleMin: CONSTELLATION_DETAIL_SCALE_MIN,
    scaleMax: CONSTELLATION_DETAIL_SCALE_MAX,
}

const crabRock: Constellation = {
    points: [
        [0.10, 0.34], [0.24, 0.26], [0.33, 0.08, true], [0.47, 0.24],
        [0.61, 0.08, true], [0.70, 0.26], [0.90, 0.34], [0.96, 0.48],
        [0.82, 0.60], [0.60, 0.67], [0.40, 0.67], [0.18, 0.60],
        [0.04, 0.48], [0.40, 0.46, true], [0.60, 0.46, true], [0.90, 0.74],
        [0.97, 0.85], [0.68, 0.80], [0.72, 0.90], [0.32, 0.80],
        [0.28, 0.90], [0.10, 0.74], [0.03, 0.85],
    ],
    paths: [
        [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 0],
        [8, 15, 16],
        [9, 17, 18],
        [10, 19, 20],
        [11, 21, 22],
    ],
    scaleMin: CONSTELLATION_DETAIL_SCALE_MIN,
    scaleMax: CONSTELLATION_DETAIL_SCALE_MAX,
}

const crabProper: Constellation = {
    points: [
        [0.14, 0.50], [0.10, 0.42], [0.20, 0.35], [0.28, 0.38],
        [0.34, 0.33], [0.45, 0.35], [0.55, 0.32], [0.68, 0.35],
        [0.78, 0.33], [0.86, 0.39], [0.91, 0.47], [0.86, 0.57],
        [0.72, 0.63], [0.57, 0.66], [0.43, 0.66], [0.28, 0.62],
        [0.18, 0.57], [0.46, 0.60, true], [0.54, 0.60, true], [0.48, 0.46],
        [0.30, 0.50], [0.70, 0.51], [0.04, 0.56], [0.02, 0.69, true],
        [0.10, 0.70], [0.12, 0.82, true], [0.23, 0.74], [0.27, 0.84, true],
        [0.99, 0.54], [0.97, 0.67, true], [0.94, 0.70], [0.91, 0.82, true],
        [0.79, 0.74], [0.75, 0.84, true], [0.24, 0.33], [0.73, 0.32],
        [0.65, 0.65], [0.23, 0.60],
    ],
    paths: [
        [0, 1, 2, 34, 3, 4, 5, 6, 7, 35, 8, 9, 10, 11, 12, 36, 13, 14, 15, 37, 16, 0],
        [2, 20],
        [4, 20],
        [34, 20, 19, 21],
        [7, 21],
        [9, 21],
        [35, 21],
        [5, 19],
        [6, 19],
        [20, 16],
        [21, 11],
        [0, 22, 23],
        [16, 24, 25],
        [15, 26, 27],
        [10, 28, 29],
        [11, 30, 31],
        [12, 32, 33],
    ],
    scaleMin: CONSTELLATION_CRAB_PROPER_SCALE_MIN,
    scaleMax: CONSTELLATION_CRAB_PROPER_SCALE_MAX,
}

const boat: Constellation = {
    points: [
        [0, 0.32, true], [0.34, 0.39], [0.5, 0.16, true], [0.66, 0.39],
        [1, 0.32, true], [0.76, 0.64], [0.24, 0.64], [0.5, 0.43, true],
    ],
    paths: [
        [0, 1, 7, 3, 4, 5, 6, 0],
        [1, 2, 3],
        [2, 7, 6],
    ],
    scaleMin: 120,
    scaleMax: 180,
}

const butterfly: Constellation = {
    points: [
        [0.48, 0.44, true], [0.23, 0.18], [0.03, 0.13, true], [0.09, 0.40],
        [0.25, 0.54], [0.19, 0.73], [0.29, 0.85, true], [0.43, 0.78],
        [0.51, 0.58, true], [0.64, 0.74], [0.80, 0.76, true], [0.85, 0.61],
        [0.74, 0.47], [0.88, 0.29], [0.90, 0.03, true], [0.68, 0.15],
        [0.36, 0.28], [0.55, 0.23],
    ],
    paths: [
        [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 0],
        [4, 8, 12],
        [8, 0, 16],
        [0, 17],
    ],
    scaleMin: 120,
    scaleMax: 162,
}

const jellyfish: Constellation = {
    points: [
        [0.17, 0.34, true], [0.27, 0.14], [0.43, 0.07], [0.60, 0.08, true],
        [0.76, 0.17], [0.84, 0.34], [0.82, 0.47, true], [0.64, 0.48],
        [0.48, 0.39, true], [0.30, 0.41], [0.28, 0.54], [0.17, 0.66, true],
        [0.48, 0.58], [0.36, 0.74], [0.40, 0.94, true], [0.69, 0.62],
        [0.62, 0.78, true], [0.52, 0.25],
    ],
    paths: [
        [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0],
        [9, 10, 11],
        [8, 12, 13, 14],
        [7, 15, 16],
    ],
    scaleMin: 140,
    scaleMax: 185,
}

const turtle: Constellation = {
    points: [
        [0.54, 0.25, true], [0.68, 0.32], [0.73, 0.50, true], [0.62, 0.66],
        [0.38, 0.78, true], [0.27, 0.56], [0.31, 0.37, true], [0.64, 0.09],
        [0.76, 0.08, true], [0.80, 0.19], [0.30, 0.15], [0.04, 0.20, true],
        [0.90, 0.44], [0.94, 0.71, true], [0.68, 0.83, true], [0.52, 0.72],
        [0.32, 0.68], [0.12, 0.62, true], [0.50, 0.51, true],
    ],
    paths: [
        [0, 1, 2, 3, 15, 4, 16, 5, 6, 0],
        [0, 7, 8, 9, 1],
        [0, 10, 11, 6],
        [1, 12, 13, 2],
        [3, 14, 15],
        [5, 17, 16],
        [6, 18, 2],
    ],
    scaleMin: 155,
    scaleMax: 208,
}

const bench: Constellation = {
    points: [
        [0.04, 0.54, true], [0.45, 0.54], [0.55, 0.54], [0.96, 0.54, true],
        [0.87, 0.63], [0.74, 0.63], [0.26, 0.63], [0.13, 0.63],
        [0.19, 0.80, true], [0.81, 0.80, true], [0.45, 0.34], [0.55, 0.34],
        [0.49, 0.28, true], [0.44, 0.22], [0.53, 0.08, true], [0.56, 0.21],
    ],
    paths: [
        [0, 1, 2, 3, 4, 5, 6, 7, 0],
        [6, 8],
        [5, 9],
        [1, 10, 11, 2],
        [12, 13, 14, 15, 12],
    ],
    scaleMin: 138,
    scaleMax: 176,
}

const lantern: Constellation = {
    points: [
        [0.50, 0.03, true], [0.24, 0.20], [0.31, 0.28], [0.34, 0.63, true],
        [0.50, 0.72], [0.66, 0.63, true], [0.69, 0.28], [0.76, 0.20],
        [0.50, 0.33], [0.58, 0.47], [0.50, 0.56, true], [0.42, 0.47],
        [0.46, 0.85], [0.51, 0.96, true],
    ],
    paths: [
        [0, 1, 2, 3, 4, 5, 6, 7, 0],
        [1, 7],
        [3, 5],
        [8, 9, 10, 11, 8],
        [4, 12, 13],
    ],
    scaleMin: 138,
    scaleMax: 172,
}

const paw: Constellation = {
    points: [
        [0.28, 0.67], [0.41, 0.48, true], [0.53, 0.46], [0.75, 0.60],
        [0.82, 0.76, true], [0.72, 0.84], [0.56, 0.82], [0.40, 0.91, true],
        [0.26, 0.84], [0.05, 0.42, true], [0.18, 0.43], [0.23, 0.58],
        [0.11, 0.57], [0.20, 0.22], [0.28, 0.11, true], [0.38, 0.23],
        [0.33, 0.37], [0.49, 0.17], [0.57, 0.05, true], [0.66, 0.16],
        [0.58, 0.31], [0.75, 0.31], [0.88, 0.21, true], [0.91, 0.36],
        [0.79, 0.45],
    ],
    paths: [
        [0, 1, 2, 3, 4, 5, 6, 7, 8, 0],
        [9, 10, 11, 12, 9],
        [13, 14, 15, 16, 13],
        [17, 18, 19, 20, 17],
        [21, 22, 23, 24, 21],
    ],
    scaleMin: 100,
    scaleMax: 130,
}

type Family = Readonly<Record<string, Constellation>>

export const constellationFamilies: readonly Family[] = [
    {crab, "crab-detailed": crabDetailed, "crab-rock": crabRock, "crab-proper": crabProper},
    {manta, "manta-detailed": mantaDetailed},
    {boat},
    {butterfly},
    {jellyfish},
    {turtle},
    {bench},
    {lantern},
    {paw},
]

export function createConstellationPicker() {
    const nextFamily = createSkyRotation(constellationFamilies)
    return () => pick(Object.values(nextFamily()))
}
