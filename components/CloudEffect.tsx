"use client"

import {useEffect, useRef, useState} from "react"
import {useIsDark} from "@/lib/theme"
import type {Constellation} from "@/components/cloud-constellations"

interface Sprite {
    canvas: HTMLCanvasElement
    half: number
}

interface CloudParticle {
    x: number
    y: number
    radius: number
    speed: number
    opacity: number
    drawHalf: number
    spriteIndex: number
}

interface Star {
    x: number
    y: number
    sprite: Sprite
    baseAlpha: number
    twinklePhase: number
    twinkleSpeed: number
}

interface ActiveConstellation {
    shape: Constellation
    originX: number
    originY: number
    scale: number
    appearAt: number
}

interface SceneControl {
    startConstellation: () => void
    stopConstellation: () => void
    requestFrame: () => void
}

interface StarSprites {
    round: readonly Sprite[]
    sparkle: readonly Sprite[]
    point: Sprite
    joint: Sprite
}

const STAR_DRIFT = 0.06
const THEME_FADE_MS = 1100
const STEADY_FRAME_INTERVAL_MS = 50
const BASE_FRAME_MS = 1000 / 60
const DAY_CANVAS_SCALE = 0.5
const CLOUD_SPRITE_SIZE = 128
const CLOUD_BLUR_RATIOS = [0.08, 0.14, 0.2, 0.27, 0.35, 0.44] as const

const CONSTELLATION_FIRST_DELAY_MS = 30_000
const CONSTELLATION_NEXT_MIN_MS = 120_000
const CONSTELLATION_NEXT_MAX_MS = 240_000
const CONSTELLATION_FADE_IN_MS = 3_000
const CONSTELLATION_HOLD_MS = 24_000
const CONSTELLATION_FADE_OUT_MS = 4_000
const CONSTELLATION_TOTAL_MS = CONSTELLATION_FADE_IN_MS + CONSTELLATION_HOLD_MS + CONSTELLATION_FADE_OUT_MS
const CONSTELLATION_PEAK_ALPHA = 0.5
const CONSTELLATION_LINE_ALPHA = 0.7

const CONSTELLATION_DEMO_FIRST_DELAY_MS = 800
const CONSTELLATION_DEMO_GAP_MS = 4_000

function randRange(min: number, max: number): number {
    return min + Math.random() * (max - min)
}

function easeInOut(t: number): number {
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2
}

function get2dContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
    const ctx = canvas.getContext("2d")
    if (!ctx) {
        throw new Error("Unable to create a 2d canvas context")
    }

    return ctx
}

function createSoftDiscSprite(rgb: string, blurRatio: number): HTMLCanvasElement {
    const size = CLOUD_SPRITE_SIZE
    const half = size / 2
    const canvas = document.createElement("canvas")
    canvas.width = size
    canvas.height = size

    const ctx = get2dContext(canvas)
    const extentFactor = 1 + 2.5 * blurRatio
    const coreRatio = Math.max(0, (1 - blurRatio) / extentFactor)
    const edgeRatio = Math.min(0.95, 1 / extentFactor)
    const midOuter = edgeRatio + (1 - edgeRatio) * 0.45

    const gradient = ctx.createRadialGradient(half, half, 0, half, half, half)
    gradient.addColorStop(0, `rgba(${rgb}, 1)`)
    if (coreRatio > 0.02) {
        gradient.addColorStop(coreRatio, `rgba(${rgb}, 0.98)`)
    }
    gradient.addColorStop(edgeRatio, `rgba(${rgb}, 0.5)`)
    gradient.addColorStop(midOuter, `rgba(${rgb}, 0.14)`)
    gradient.addColorStop(1, `rgba(${rgb}, 0)`)

    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, size, size)

    return canvas
}

function pickBlurBucket(blurRatio: number): number {
    let bestIndex = 0
    let bestDistance = Math.abs(CLOUD_BLUR_RATIOS[0] - blurRatio)

    for (let i = 1; i < CLOUD_BLUR_RATIOS.length; i++) {
        const distance = Math.abs(CLOUD_BLUR_RATIOS[i] - blurRatio)
        if (distance < bestDistance) {
            bestDistance = distance
            bestIndex = i
        }
    }

    return bestIndex
}

function createRoundStarSprite(radius: number): Sprite {
    const glow = radius * 3
    const half = Math.ceil(glow) + 2
    const size = 2 * half
    const canvas = document.createElement("canvas")

    canvas.width = size
    canvas.height = size

    const ctx = get2dContext(canvas)
    const gradient = ctx.createRadialGradient(half, half, 0, half, half, glow)

    gradient.addColorStop(0, "rgba(255, 255, 255, 1)")
    gradient.addColorStop(0.25, "rgba(226, 236, 255, 0.85)")
    gradient.addColorStop(0.6, "rgba(150, 176, 255, 0.22)")
    gradient.addColorStop(1, "rgba(150, 176, 255, 0)")

    ctx.fillStyle = gradient
    ctx.beginPath()
    ctx.arc(half, half, glow, 0, Math.PI * 2)
    ctx.fill()

    return {canvas, half}
}

function createSparkleStarSprite(radius: number): Sprite {
    const reach = radius * 4.5
    const inner = reach * 0.26
    const half = Math.ceil(reach) + 2
    const size = 2 * half
    const canvas = document.createElement("canvas")

    canvas.width = size
    canvas.height = size

    const ctx = get2dContext(canvas)
    ctx.translate(half, half)

    const spikes = ctx.createRadialGradient(0, 0, 0, 0, 0, reach)
    spikes.addColorStop(0, "rgba(255, 255, 255, 1)")
    spikes.addColorStop(0.5, "rgba(214, 226, 255, 0.5)")
    spikes.addColorStop(1, "rgba(150, 176, 255, 0)")
    ctx.fillStyle = spikes
    ctx.beginPath()

    for (let i = 0; i < 8; i++) {
        const angle = (Math.PI / 4) * i - Math.PI / 2
        const distance = i % 2 === 0 ? reach : inner
        const x = Math.cos(angle) * distance
        const y = Math.sin(angle) * distance

        if (i === 0) {
            ctx.moveTo(x, y)
        } else {
            ctx.lineTo(x, y)
        }
    }

    ctx.closePath()
    ctx.fill()

    const core = ctx.createRadialGradient(0, 0, 0, 0, 0, radius * 1.3)
    core.addColorStop(0, "rgba(255, 255, 255, 1)")
    core.addColorStop(1, "rgba(255, 255, 255, 0)")
    ctx.fillStyle = core
    ctx.beginPath()
    ctx.arc(0, 0, radius * 1.3, 0, Math.PI * 2)
    ctx.fill()

    return {canvas, half}
}

function constellationAlpha(elapsed: number): number {
    if (elapsed < CONSTELLATION_FADE_IN_MS) {
        return elapsed / CONSTELLATION_FADE_IN_MS
    }

    if (elapsed < CONSTELLATION_FADE_IN_MS + CONSTELLATION_HOLD_MS) {
        return 1
    }

    if (elapsed < CONSTELLATION_TOTAL_MS) {
        return 1 - (elapsed - CONSTELLATION_FADE_IN_MS - CONSTELLATION_HOLD_MS) / CONSTELLATION_FADE_OUT_MS
    }

    return 0
}

function readForcedConstellationName(): string | null {
    if (process.env.NODE_ENV === "production") {
        return null
    }

    return new URLSearchParams(window.location.search).get("constellation")
}

function buildDayClouds(width: number, height: number): CloudParticle[] {
    const count = Math.floor(width / 20)

    return Array.from({length: count}, () => {
        const radius = Math.random() * 60 + 40
        const blur = Math.random() * 15 + 5
        const blurRatio = blur / radius

        return {
            x: Math.random() * width,
            y: Math.random() * height,
            radius,
            speed: Math.random() * 0.2 + 0.05,
            opacity: Math.random() * 0.4 + 0.1,
            drawHalf: radius + 2.5 * blur,
            spriteIndex: pickBlurBucket(blurRatio),
        }
    })
}

function buildDepthClouds(width: number, height: number): CloudParticle[] {
    const count = Math.min(Math.floor(width / 320), 5)

    return Array.from({length: count}, () => {
        const radius = Math.random() * 80 + 70
        const blur = Math.random() * 12 + 14

        return {
            x: Math.random() * width,
            y: Math.random() * height * 0.7,
            radius,
            speed: Math.random() * 0.05 + 0.02,
            opacity: Math.random() * 0.12 + 0.08,
            drawHalf: radius + 2.5 * blur,
            spriteIndex: 0,
        }
    })
}

function bakeStarSprites(): StarSprites {
    return {
        round: [1, 1.4, 1.9, 2.6].map(createRoundStarSprite),
        sparkle: [1.6, 2.3].map(createSparkleStarSprite),
        point: createRoundStarSprite(1.5),
        joint: createRoundStarSprite(2.3),
    }
}

function scatterStars(width: number, height: number, sprites: StarSprites): Star[] {
    const count = Math.min(Math.floor(width / 12), 180)

    return Array.from({length: count}, () => {
        const sparkle = Math.random() < 0.12
        const roundSprite = sprites.round[Math.floor(Math.random() * Math.random() * sprites.round.length)] ?? sprites.round[0]
        const sparkleSprite = sprites.sparkle[Math.floor(Math.random() * sprites.sparkle.length)] ?? sprites.sparkle[0]

        return {
            x: Math.random() * width,
            y: Math.random() * height,
            sprite: sparkle ? sparkleSprite : roundSprite,
            baseAlpha: sparkle ? randRange(0.7, 1) : randRange(0.35, 0.9),
            twinklePhase: Math.random() * Math.PI * 2,
            twinkleSpeed: randRange(0.0008, 0.0022),
        }
    })
}

function rescatterClouds(list: CloudParticle[], width: number, ceiling: number): void {
    for (const particle of list) {
        particle.x = Math.random() * width
        particle.y = Math.random() * ceiling
    }
}

function readDark(): boolean {
    if (typeof document === "undefined") {
        return false
    }

    return document.documentElement.classList.contains("dark")
}

function readReducedMotion(): boolean {
    if (typeof window === "undefined") {
        return false
    }

    return window.matchMedia("(prefers-reduced-motion: reduce)").matches
}

export function CloudEffect() {
    const canvasRef = useRef<HTMLCanvasElement>(null)
    const isDark = useIsDark()
    const [reducedMotion, setReducedMotion] = useState<boolean>(readReducedMotion)

    const reducedRef = useRef<boolean>(reducedMotion)
    const nightAlphaRef = useRef<number>(isDark ? 1 : 0)
    const fadeRef = useRef<{start: number; from: number; to: number} | null>(null)
    const controlRef = useRef<SceneControl | null>(null)
    const firstThemeRun = useRef<boolean>(true)

    useEffect(() => {
        const query = window.matchMedia("(prefers-reduced-motion: reduce)")
        const onChange = () => setReducedMotion(query.matches)
        query.addEventListener("change", onChange)

        return () => query.removeEventListener("change", onChange)
    }, [])

    useEffect(() => {
        reducedRef.current = reducedMotion
    }, [reducedMotion])

    useEffect(() => {
        const canvas = canvasRef.current
        if (!canvas) {
            return
        }

        const ctx = canvas.getContext("2d")
        if (!ctx) {
            return
        }

        let viewportWidth = window.innerWidth
        let viewportHeight = window.innerHeight
        let canvasScale = 1

        const syncCanvasResolution = (desiredScale: number) => {
            const targetWidth = Math.max(1, Math.ceil(viewportWidth * desiredScale))
            const targetHeight = Math.max(1, Math.ceil(viewportHeight * desiredScale))

            if (canvasScale === desiredScale && canvas.width === targetWidth && canvas.height === targetHeight) {
                return
            }

            canvasScale = desiredScale
            canvas.width = targetWidth
            canvas.height = targetHeight
            ctx.setTransform(desiredScale, 0, 0, desiredScale, 0, 0)
        }

        let dayCloudSprites: HTMLCanvasElement[] | null = null
        let clouds: CloudParticle[] | null = null
        let depthCloudSprite: HTMLCanvasElement | null = null
        let depthClouds: CloudParticle[] | null = null
        let starSprites: StarSprites | null = null
        let stars: Star[] | null = null

        const ensureDayScene = () => {
            if (dayCloudSprites === null) {
                dayCloudSprites = CLOUD_BLUR_RATIOS.map((ratio) => createSoftDiscSprite("255, 255, 255", ratio))
            }
            if (clouds === null) {
                clouds = buildDayClouds(viewportWidth, viewportHeight)
            }
        }

        const ensureNightScene = () => {
            if (depthCloudSprite === null) {
                depthCloudSprite = createSoftDiscSprite("8, 14, 38", 0.2)
            }
            if (depthClouds === null) {
                depthClouds = buildDepthClouds(viewportWidth, viewportHeight)
            }
            if (starSprites === null) {
                starSprites = bakeStarSprites()
            }
            if (stars === null) {
                stars = scatterStars(viewportWidth, viewportHeight, starSprites)
            }
        }

        let active: ActiveConstellation | null = null
        let constellationTimer: number | undefined
        let disposed = false
        const forcedName = readForcedConstellationName()
        const demo = forcedName !== null

        const spawn = async () => {
            const {constellationShapes, getNamedConstellation} = await import("@/components/cloud-constellations")
            if (disposed || reducedRef.current) {
                return
            }

            const shape = forcedName !== null
                ? getNamedConstellation(forcedName)
                : constellationShapes[Math.floor(Math.random() * constellationShapes.length)] ?? constellationShapes[0]
            if (!shape) {
                return
            }

            const scale = randRange(shape.scaleMin, shape.scaleMax)
            const extentX = Math.max(...shape.points.map((point) => point.x)) * scale
            const extentY = Math.max(...shape.points.map((point) => point.y)) * scale
            const onLeft = Math.random() < 0.5
            const xBand = onLeft ? randRange(0.04, 0.18) : randRange(0.62, 0.8)
            active = {
                shape,
                originX: Math.min(xBand * viewportWidth, viewportWidth - extentX),
                originY: Math.min(randRange(0.07, 0.3) * viewportHeight, viewportHeight - extentY),
                scale,
                appearAt: performance.now(),
            }
        }

        const cycle = () => {
            void spawn().then(() => {
                if (disposed) {
                    return
                }
                constellationTimer = window.setTimeout(() => {
                    active = null
                    const gap = demo ? CONSTELLATION_DEMO_GAP_MS : randRange(CONSTELLATION_NEXT_MIN_MS, CONSTELLATION_NEXT_MAX_MS)
                    constellationTimer = window.setTimeout(cycle, gap)
                }, CONSTELLATION_TOTAL_MS)
            })
        }

        const startConstellation = () => {
            if (reducedRef.current || constellationTimer !== undefined || active !== null) {
                return
            }

            constellationTimer = window.setTimeout(cycle, demo ? CONSTELLATION_DEMO_FIRST_DELAY_MS : CONSTELLATION_FIRST_DELAY_MS)
        }

        const stopConstellation = () => {
            if (constellationTimer !== undefined) {
                window.clearTimeout(constellationTimer)
                constellationTimer = undefined
            }

            active = null
        }

        const drawClouds = (
            list: CloudParticle[],
            sprites: readonly HTMLCanvasElement[],
            sceneAlpha: number,
            step: number,
            wrapCeiling: number,
        ) => {
            for (const particle of list) {
                const sprite = sprites[particle.spriteIndex] ?? sprites[0]
                if (!sprite) {
                    continue
                }

                const drawSize = particle.drawHalf * 2
                ctx.globalAlpha = sceneAlpha * particle.opacity
                ctx.drawImage(sprite, particle.x - particle.drawHalf, particle.y - particle.drawHalf, drawSize, drawSize)

                if (step > 0) {
                    particle.x += particle.speed * step

                    if (particle.x - particle.radius > viewportWidth) {
                        particle.x = -particle.radius
                        particle.y = Math.random() * wrapCeiling
                    }
                }
            }

            ctx.globalAlpha = 1
        }

        const drawStars = (starList: Star[], sceneAlpha: number, now: number, step: number) => {
            const animate = step > 0
            for (const star of starList) {
                const twinkle = animate ? 0.6 + 0.4 * Math.sin(now * star.twinkleSpeed + star.twinklePhase) : 1
                ctx.globalAlpha = star.baseAlpha * twinkle * sceneAlpha
                ctx.drawImage(star.sprite.canvas, star.x - star.sprite.half, star.y - star.sprite.half)

                if (animate) {
                    star.x += STAR_DRIFT * step

                    if (star.x - star.sprite.half > viewportWidth) {
                        star.x = -star.sprite.half
                    }
                }
            }

            ctx.globalAlpha = 1
        }

        const drawConstellation = (sprites: StarSprites, now: number, sceneAlpha: number, step: number) => {
            if (active === null) {
                return
            }

            if (step > 0) {
                active.originX += STAR_DRIFT * step
            }

            const fade = constellationAlpha(now - active.appearAt) * CONSTELLATION_PEAK_ALPHA * sceneAlpha
            if (fade <= 0) {
                return
            }

            const {shape, originX, originY, scale} = active

            ctx.globalAlpha = fade * CONSTELLATION_LINE_ALPHA
            ctx.strokeStyle = "rgba(198, 212, 255, 1)"
            ctx.lineWidth = 1
            ctx.beginPath()

            for (const [from, to] of shape.segments) {
                const start = shape.points[from]
                const end = shape.points[to]
                if (start === undefined || end === undefined) {
                    continue
                }

                ctx.moveTo(originX + start.x * scale, originY + start.y * scale)
                ctx.lineTo(originX + end.x * scale, originY + end.y * scale)
            }

            ctx.stroke()

            for (const point of shape.points) {
                const sprite = point.joint ? sprites.joint : sprites.point
                ctx.globalAlpha = fade * (point.joint ? 0.95 : 0.6)
                ctx.drawImage(sprite.canvas, originX + point.x * scale - sprite.half, originY + point.y * scale - sprite.half)
            }

            ctx.globalAlpha = 1
        }

        const render = (now: number, step: number) => {
            const fade = fadeRef.current
            if (fade !== null) {
                const t = Math.min((now - fade.start) / THEME_FADE_MS, 1)
                nightAlphaRef.current = fade.from + (fade.to - fade.from) * easeInOut(t)

                if (t >= 1) {
                    nightAlphaRef.current = fade.to
                    fadeRef.current = null
                }
            }

            const night = nightAlphaRef.current
            const day = 1 - night
            syncCanvasResolution(night > 0.001 ? 1 : DAY_CANVAS_SCALE)

            ctx.clearRect(0, 0, viewportWidth, viewportHeight)

            if (day > 0.001) {
                ensureDayScene()
                if (clouds && dayCloudSprites) {
                    drawClouds(clouds, dayCloudSprites, day, step, viewportHeight)
                }
            }

            if (night > 0.001) {
                ensureNightScene()
                if (depthClouds && depthCloudSprite) {
                    drawClouds(depthClouds, [depthCloudSprite], night, step, viewportHeight * 0.7)
                }
                if (stars) {
                    drawStars(stars, night, now, step)
                }
                if (starSprites) {
                    drawConstellation(starSprites, now, night, step)
                }
            }
        }

        let frame: number | undefined
        let lastRenderAt = performance.now()

        const loop = (now: number) => {
            frame = undefined
            if (document.hidden) {
                return
            }

            const elapsed = now - lastRenderAt
            const isFading = fadeRef.current !== null
            if (isFading || elapsed >= STEADY_FRAME_INTERVAL_MS) {
                const step = reducedRef.current ? 0 : Math.min(elapsed, 100) / BASE_FRAME_MS
                lastRenderAt = now
                render(now, step)
            }

            frame = requestAnimationFrame(loop)
        }

        const requestFrame = () => {
            if (frame !== undefined) {
                return
            }

            frame = requestAnimationFrame((now) => {
                frame = undefined
                lastRenderAt = now
                render(now, 0)
            })
        }

        const handleVisibilityChange = () => {
            if (reducedRef.current) {
                return
            }

            if (document.hidden) {
                if (frame !== undefined) {
                    cancelAnimationFrame(frame)
                    frame = undefined
                }
            } else if (frame === undefined) {
                lastRenderAt = performance.now()
                frame = requestAnimationFrame(loop)
            }
        }

        let resizeFrame: number | undefined

        const handleResize = () => {
            if (resizeFrame !== undefined) {
                return
            }

            resizeFrame = requestAnimationFrame(() => {
                resizeFrame = undefined
                viewportWidth = window.innerWidth
                viewportHeight = window.innerHeight
                syncCanvasResolution(nightAlphaRef.current > 0.001 ? 1 : DAY_CANVAS_SCALE)
                if (stars !== null && starSprites !== null) {
                    stars = scatterStars(viewportWidth, viewportHeight, starSprites)
                }
                if (clouds !== null) {
                    rescatterClouds(clouds, viewportWidth, viewportHeight)
                }
                if (depthClouds !== null) {
                    rescatterClouds(depthClouds, viewportWidth, viewportHeight * 0.7)
                }
                requestFrame()
            })
        }

        window.addEventListener("resize", handleResize)
        document.addEventListener("visibilitychange", handleVisibilityChange)

        controlRef.current = {startConstellation, stopConstellation, requestFrame}

        const startDark = readDark()
        nightAlphaRef.current = startDark ? 1 : 0
        fadeRef.current = null

        render(lastRenderAt, 0)

        if (!reducedMotion) {
            frame = requestAnimationFrame(loop)

            if (startDark) {
                startConstellation()
            }
        }

        return () => {
            disposed = true
            window.removeEventListener("resize", handleResize)
            document.removeEventListener("visibilitychange", handleVisibilityChange)
            stopConstellation()

            if (frame !== undefined) {
                cancelAnimationFrame(frame)
            }

            if (resizeFrame !== undefined) {
                cancelAnimationFrame(resizeFrame)
            }

            controlRef.current = null
        }
    }, [reducedMotion])

    useEffect(() => {
        if (firstThemeRun.current) {
            firstThemeRun.current = false

            return
        }

        const control = controlRef.current
        if (control === null) {
            return
        }

        if (reducedRef.current) {
            nightAlphaRef.current = isDark ? 1 : 0
            control.stopConstellation()
            control.requestFrame()

            return
        }

        fadeRef.current = {start: performance.now(), from: nightAlphaRef.current, to: isDark ? 1 : 0}

        if (isDark) {
            control.startConstellation()
        } else {
            control.stopConstellation()
        }
    }, [isDark])

    return (
        <div className="absolute inset-0">
            <div aria-hidden className="sky-gradient-day absolute inset-0" />
            <div aria-hidden className="sky-gradient-night absolute inset-0" />
            <canvas
                ref={canvasRef}
                className="absolute inset-0 block h-full w-full"
                style={{WebkitTapHighlightColor: "transparent"}}
            />
        </div>
    )
}
