"use client"

import {useEffect, useRef, useState} from "react"
import type {Constellation, DayFlight, DayVisitor} from "@/lib/sky-visits"
import {createSkyMotion, starTravel} from "@/lib/sky-motion"
import {getCurrentSkyDay} from "@/lib/sky-day"
import {useIsDark} from "@/lib/theme"

interface Sprite {
    canvas: HTMLCanvasElement
    half: number
}

interface Cloud {
    x: number
    y: number
    speed: number
    sprite: ReturnType<typeof createCloudSprite>
    breeze?: {
        originalScale: number
        phase: number
        heading: number
        rise: number
    }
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
}

type SkyVisitsModule = typeof import("@/lib/sky-visits")
type SkyVisitRuntime = ReturnType<SkyVisitsModule["createSkyVisitRuntime"]>

const THEME_FADE_MS = 1100

const CONSTELLATION_SECONDS = 31
const CONSTELLATION_PEAK_ALPHA = 0.5
const CONSTELLATION_LINE_ALPHA = 0.7
const CLOUD_SPRITE_SCALE = 0.5
const VISIT_PRELOAD_LEAD_SECONDS = 4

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

function createCloudSprite(radius: number, blur: number, opacity: number, rgb: string) {
    const padding = Math.ceil(3 * blur) + 2
    const half = Math.ceil(radius) + padding
    const scaledRadius = radius * CLOUD_SPRITE_SCALE
    const scaledBlur = blur * CLOUD_SPRITE_SCALE
    const scaledHalf = Math.ceil(half * CLOUD_SPRITE_SCALE)
    const scaledSize = 2 * scaledHalf
    const canvas = document.createElement("canvas")

    canvas.width = scaledSize
    canvas.height = scaledSize

    const ctx = get2dContext(canvas)

    // Draw only the blurred shadow. WebKit ignores canvas filters, and shadowBlur uses twice the blur radius.
    ctx.shadowColor = `rgba(${rgb}, ${opacity})`
    ctx.shadowBlur = 2 * scaledBlur
    ctx.shadowOffsetX = scaledSize
    ctx.beginPath()
    ctx.arc(-scaledHalf, scaledHalf, scaledRadius, 0, Math.PI * 2)
    ctx.fill()

    return {canvas, half, radius, opacity}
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

function hasSkyPreviewParams(): boolean {
    if (process.env.NODE_ENV !== "development") {
        return false
    }
    const params = new URLSearchParams(window.location.search)
    return params.has("constellation") || params.has("day")
}

function breezeScale(width: number) {
    return Math.min(1, Math.max(0.7, Math.sqrt(width / 720)))
}

function forEachCloudPosition(
    clouds: Cloud[], seconds: number, width: number, height: number,
    visit: (sprite: Cloud["sprite"], x: number, y: number, scale: number) => void,
) {
    const scale = breezeScale(width)
    for (const cloud of clouds) {
        const {sprite, breeze} = cloud
        const ratio = breeze ? scale / breeze.originalScale : 1
        let distance = cloud.x * width + seconds * cloud.speed * ratio
        let rise = 0
        if (breeze) {
            const {heading, phase} = breeze
            distance += 8 * (Math.sin(seconds * 0.128 + heading) - Math.sin(heading))
            rise = breeze.rise * ratio * (0.8 * Math.sin(seconds * 0.116 + heading) + 0.43 * Math.sin(seconds * 0.194 + phase))
        }

        // Introduce the next pass at a different height while the previous one drifts out.
        const lap = Math.floor(distance / width)
        const centre = distance % width
        const half = sprite.half * ratio
        const first = centre > width - half ? -1 : 0
        const last = centre < half ? 1 : 0
        for (let copy = first; copy <= last; copy++) {
            const x = centre + copy * width
            const y = (cloud.y + (lap - copy) * 0.61 + 1) % 1 * height + rise
            visit(sprite, x, y, ratio)
        }
    }
}

function planFlight(visitor: DayVisitor, clouds: Cloud[], seconds: number, width: number, height: number, flightSeconds: number): DayFlight {
    const scale = Math.min(1, Math.max(0.65, width / 760))
    const midpoint = seconds + flightSeconds / 2
    const edgeInset = 110
    const minInset = Math.min(edgeInset, width * 0.16)
    let bestScore = -Infinity
    const flight = {visitor, x: 0, y: 0, scale, phase: randRange(0, 2 * Math.PI)}

    // Cross a bright part of a bubble midway through the flight, in the open sky beside the logo.
    forEachCloudPosition(clouds, midpoint, width, height, (sprite, cx, cy, ratio) => {
        const fromEdge = Math.min(cx, width - cx)
        const inset = Math.max(minInset, Math.min(fromEdge, width * 0.25))
        const x = cx < width / 2 ? inset : width - inset
        // On small screens the upper right bubble can sit behind the theme switch.
        const top = width - x < edgeInset ? 100 : 85 * scale
        const y = Math.max(top, Math.min(cy, width * 0.36, height * 0.45))
        const distance = Math.hypot(x - cx, y - cy)
        const score = Math.min(55 * scale, sprite.radius * ratio - distance) * sprite.opacity
        if (score > bestScore) {
            bestScore = score
            flight.x = x
            flight.y = y
        }
    })
    return flight
}

function resizeLayer<T>(items: T[], count: number, create: () => T) {
    if (items.length > count) items.length = count
    while (items.length < count) items.push(create())
}

function createBreezeCloud(width: number, scale: number): Cloud {
    const x = Math.random()
    const y = Math.random()
    const depth = Math.random()
    const radius = randRange(40, 100) * scale * (0.38 + 1.17 * depth)
    const blur = 2.5 + 0.34 * randRange(5, 20) * scale + radius * 0.2 * depth ** 3
    const opacity = 0.095 + randRange(0.1, 0.5) * (0.94 - 0.33 * depth ** 2)
    const phase = randRange(0, 2 * Math.PI)

    return {
        x, y,
        speed: (3.4 + depth * 10.6) * scale,
        sprite: createCloudSprite(radius, blur, opacity, "255, 255, 255"),
        breeze: {
            originalScale: scale,
            phase,
            heading: 4.2 * y + 0.6 * phase + 0.0027 * x * width,
            rise: randRange(14, 36) * scale,
        },
    }
}

function createDepthCloud(): Cloud {
    return {
        x: Math.random(),
        y: Math.random(),
        speed: randRange(1.2, 4.2),
        sprite: createCloudSprite(randRange(70, 150), randRange(14, 26), randRange(0.08, 0.2), "8, 14, 38"),
    }
}

interface StarSprites {
    round: readonly Sprite[]
    sparkle: readonly Sprite[]
}

function bakeStarSprites(): StarSprites {
    return {
        round: [1, 1.4, 1.9, 2.6].map(createRoundStarSprite),
        sparkle: [1.6, 2.3].map(createSparkleStarSprite),
    }
}

function createStar(sprites: StarSprites): Star {
    const sparkle = Math.random() < 0.12
    const roundSprite = sprites.round[Math.floor(Math.random() * Math.random() * sprites.round.length)]
    const sparkleSprite = sprites.sparkle[Math.floor(Math.random() * sprites.sparkle.length)]

    return {
        x: Math.random(),
        y: Math.random(),
        sprite: sparkle ? sparkleSprite : roundSprite,
        baseAlpha: sparkle ? randRange(0.7, 1) : randRange(0.35, 0.9),
        twinklePhase: Math.random() * Math.PI * 2,
        twinkleSpeed: randRange(0.8, 2.2),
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

    const nightAlphaRef = useRef<number>(isDark ? 1 : 0)
    const fadeRef = useRef<{start: number; from: number; to: number} | null>(null)
    const requestFrameRef = useRef<(() => void) | null>(null)
    const firstThemeRun = useRef<boolean>(true)

    useEffect(() => {
        const query = window.matchMedia("(prefers-reduced-motion: reduce)")
        const onChange = () => setReducedMotion(query.matches)
        query.addEventListener("change", onChange)

        return () => query.removeEventListener("change", onChange)
    }, [])

    useEffect(() => {
        const canvas = canvasRef.current
        if (!canvas) {
            return
        }

        const ctx = canvas.getContext("2d")
        if (!ctx) {
            return
        }

        let starSprites: StarSprites | null = null
        let pointSprite: Sprite | null = null
        let jointSprite: Sprite | null = null
        let guideLoaded = false
        const guide = new Image()
        const clouds: Cloud[] = []
        const depthClouds: Cloud[] = []
        const stars: Star[] = []
        const startTime = performance.now()
        const motion = createSkyMotion(startTime, reducedMotion)

        let skyDay = getCurrentSkyDay()
        let checkedMinute = -1
        let nightSky = readDark()
        let visit: ActiveConstellation | DayFlight | undefined
        let visitAt: number | undefined
        let visitModule: SkyVisitsModule | null = null
        let visitRuntime: SkyVisitRuntime | null = null
        let visitLoadStarted = false
        let disposed = false
        const previewRequested = hasSkyPreviewParams()

        const ensureVisitRuntime = () => {
            if (visitLoadStarted || reducedMotion) return
            visitLoadStarted = true
            void import("@/lib/sky-visits").then((mod) => {
                if (disposed) return
                visitModule = mod
                visitRuntime = mod.createSkyVisitRuntime(skyDay)
            })
        }

        if (previewRequested) {
            ensureVisitRuntime()
        }

        const resetVisits = () => {
            visit = undefined
            visitAt = undefined
        }

        const ensureDaySprites = (width: number) => {
            const scale = breezeScale(width)
            resizeLayer(clouds, Math.floor(width / (20 * scale ** 2)), () => createBreezeCloud(width, scale))
        }

        const ensureNightSprites = (width: number) => {
            if (starSprites === null) {
                starSprites = bakeStarSprites()
                pointSprite = createRoundStarSprite(1.5)
                jointSprite = createRoundStarSprite(2.3)
            }
            if (!guideLoaded) {
                guideLoaded = true
                guide.src = "/skies/guide.svg"
            }
            const sprites = starSprites
            resizeLayer(depthClouds, Math.min(Math.floor(width / 320), 5), createDepthCloud)
            resizeLayer(stars, Math.min(Math.floor(width / 12), 180), () => createStar(sprites))
        }

        let needsResize = true
        let dayLayerWidth = -1
        let nightLayerWidth = -1
        const resizeSky = () => {
            const width = window.innerWidth
            if (canvas.width !== width) {
                resetVisits()
                canvas.width = width
            }
            if (canvas.height !== window.innerHeight) canvas.height = window.innerHeight
            needsResize = false
        }

        const guidePosition = () => {
            const {width, height} = canvas
            const half = Math.min(112, Math.max(56, width * 0.064))
            return {
                half,
                x: motion.starX(width * 0.148, width, half),
                y: Math.min(height * 0.403, width * 0.3425),
            }
        }

        const spawnConstellation = (runtime: SkyVisitRuntime): ActiveConstellation => {
            const shape = runtime.preview.constellation ?? runtime.pickers.constellation(skyDay)
            const {width, height} = canvas
            const span = Math.min(width, height)
            const narrow = width < 820
            const margin = width * (narrow ? 0.025 : 0.04)
            const scale = Math.min(randRange(shape.scaleMin, shape.scaleMax), span * (narrow ? 0.18 : 0.2))
            const left = narrow || Math.random() < 0.5
            const originX = left ? margin : width - margin - scale - starTravel(CONSTELLATION_SECONDS)
            // On phones the longest clear path is below the logo's curve once the guide has passed.
            const below = narrow && guidePosition().x > margin + scale + 20
            const originY = span * (below ? 0.28 : randRange(0.06, 0.105))
            return {shape, originX, originY, scale}
        }

        const drawClouds = (list: Cloud[], sceneAlpha: number, seconds: number, height: number) => {
            ctx.globalAlpha = sceneAlpha
            forEachCloudPosition(list, seconds, canvas.width, height, (sprite, x, y, ratio) => {
                const half = sprite.half * ratio
                ctx.drawImage(sprite.canvas, x - half, y - half, 2 * half, 2 * half)
            })
            ctx.globalAlpha = 1
        }

        const drawStars = (sceneAlpha: number, nightSeconds: number) => {
            const {width, height} = canvas
            if (guide.naturalWidth > 0) {
                const {x, y, half} = guidePosition()
                const pulse = reducedMotion ? 1 : 0.825 + 0.175 * Math.cos(nightSeconds * 2 * Math.PI / 9)
                ctx.globalAlpha = sceneAlpha * pulse
                ctx.drawImage(guide, x - half, y - half, 2 * half, 2 * half)
            }
            for (const star of stars) {
                const twinkle = reducedMotion ? 1 : 0.6 + 0.4 * Math.sin(nightSeconds * star.twinkleSpeed + star.twinklePhase)
                ctx.globalAlpha = star.baseAlpha * twinkle * sceneAlpha
                const {half} = star.sprite
                const x = motion.starX(star.x * width, width, half)
                ctx.drawImage(star.sprite.canvas, x - half, star.y * height - half)
            }

            ctx.globalAlpha = 1
        }

        const drawConstellation = (active: ActiveConstellation, elapsed: number, visibility: number) => {
            if (!pointSprite || !jointSprite) return
            const fade = visibility * CONSTELLATION_PEAK_ALPHA
            const {shape, originY, scale} = active
            const originX = active.originX + starTravel(elapsed)

            ctx.globalAlpha = fade * visibility * CONSTELLATION_LINE_ALPHA
            ctx.strokeStyle = "rgba(198, 212, 255, 1)"
            ctx.lineWidth = 1
            ctx.lineJoin = "round"
            ctx.beginPath()

            for (const path of shape.paths) {
                const [startX, startY] = shape.points[path[0]]
                ctx.moveTo(originX + startX * scale, originY + startY * scale)
                for (let i = 1; i < path.length; i++) {
                    const [x, y] = shape.points[path[i]]
                    ctx.lineTo(originX + x * scale, originY + y * scale)
                }
            }

            ctx.stroke()

            for (const [x, y, bright] of shape.points) {
                const sprite = bright ? jointSprite : pointSprite
                const twinkle = 0.13 * Math.sin(elapsed * 1.6 + 17 * x + 11 * y)
                ctx.globalAlpha = fade * ((bright ? 0.95 : 0.6) + twinkle)
                ctx.drawImage(sprite.canvas, originX + x * scale - sprite.half, originY + y * scale - sprite.half)
            }

            ctx.globalAlpha = 1
        }

        const drawVisit = (seconds: number, sceneAlpha: number) => {
            if (reducedMotion || (!visit && sceneAlpha < 1)) return
            visitAt ??= seconds + (previewRequested ? 0.8 : 30)
            const elapsed = seconds - visitAt
            if (elapsed < -VISIT_PRELOAD_LEAD_SECONDS) return
            ensureVisitRuntime()
            if (elapsed < 0 || !visitModule || !visitRuntime) return

            const demo = nightSky ? visitRuntime.preview.constellation : visitRuntime.preview.flight
            const duration = nightSky ? CONSTELLATION_SECONDS : visitModule.FLIGHT_SECONDS
            if (elapsed >= duration) {
                visit = undefined
                visitAt = seconds + (demo ? 4 : randRange(120, 240))
                return
            }

            // Sky resets on a minute boundary, including when a paused tab returns on another day.
            const minute = Math.floor(Date.now() / 60_000)
            if (minute !== checkedMinute) {
                checkedMinute = minute
                const previousDay = skyDay
                skyDay = getCurrentSkyDay()
                if (visit && previousDay !== skyDay) {
                    resetVisits()
                    return
                }
            }

            if (!visit) {
                if (nightSky) {
                    visit = spawnConstellation(visitRuntime)
                } else {
                    visit = planFlight(
                        visitRuntime.preview.flight ?? visitRuntime.pickers.visitor(skyDay),
                        clouds,
                        visitAt,
                        canvas.width,
                        canvas.height,
                        visitModule.FLIGHT_SECONDS,
                    )
                }
            }

            const visibility = sceneAlpha * Math.min(1, elapsed / 3, (duration - elapsed) / 4)
            if ("shape" in visit) {
                drawConstellation(visit, elapsed, visibility)
            } else {
                visitModule.drawDayFlight(ctx, visit, elapsed, visibility)
            }
        }

        const render = (now: number) => {
            if (needsResize) resizeSky()
            const fade = fadeRef.current
            if (fade !== null) {
                const t = Math.min((now - fade.start) / THEME_FADE_MS, 1)
                nightAlphaRef.current = fade.from + (fade.to - fade.from) * easeInOut(t)

                if (t >= 1) {
                    nightAlphaRef.current = fade.to
                    fadeRef.current = null
                    const nowDark = fade.to === 1
                    if (nightSky !== nowDark) {
                        nightSky = nowDark
                        resetVisits()
                    }
                }
            }

            const night = nightAlphaRef.current
            const day = 1 - night
            const {daySeconds, nightSeconds} = motion.advance(now, night)

            ctx.clearRect(0, 0, canvas.width, canvas.height)

            if (day > 0) {
                if (dayLayerWidth !== canvas.width) {
                    ensureDaySprites(canvas.width)
                    dayLayerWidth = canvas.width
                }
                drawClouds(clouds, day, daySeconds, canvas.height)
                if (!nightSky) drawVisit(daySeconds, day)
            }

            if (night > 0) {
                if (nightLayerWidth !== canvas.width) {
                    ensureNightSprites(canvas.width)
                    nightLayerWidth = canvas.width
                }
                drawClouds(depthClouds, night, nightSeconds, canvas.height * 0.7)
                drawStars(night, nightSeconds)
                if (nightSky) drawVisit(nightSeconds, night)
            }
        }

        let frame: number | undefined

        const loop = (now: number) => {
            frame = undefined
            if (document.hidden) return
            render(now)
            frame = requestAnimationFrame(loop)
        }

        const startLoop = () => {
            if (reducedMotion || frame !== undefined || document.hidden) return
            frame = requestAnimationFrame(loop)
        }

        const stopLoop = () => {
            if (frame !== undefined) {
                cancelAnimationFrame(frame)
                frame = undefined
            }
        }

        const handleVisibilityChange = () => {
            if (document.hidden) {
                stopLoop()
            } else {
                motion.resume(performance.now())
                if (reducedMotion) {
                    if (needsResize) requestFrame()
                } else {
                    startLoop()
                }
            }
        }

        const requestFrame = () => {
            if (document.hidden || frame !== undefined) {
                return
            }

            if (!reducedMotion) {
                startLoop()
                return
            }

            frame = requestAnimationFrame((now) => {
                frame = undefined
                render(now)
            })
        }

        const handleResize = () => {
            needsResize = true
            dayLayerWidth = -1
            nightLayerWidth = -1
            requestFrame()
        }

        guide.onload = requestFrame
        document.addEventListener("visibilitychange", handleVisibilityChange)
        window.addEventListener("resize", handleResize)

        requestFrameRef.current = requestFrame
        nightAlphaRef.current = nightSky ? 1 : 0
        fadeRef.current = null

        render(startTime)
        startLoop()

        return () => {
            disposed = true
            guide.onload = null
            document.removeEventListener("visibilitychange", handleVisibilityChange)
            window.removeEventListener("resize", handleResize)
            stopLoop()
            requestFrameRef.current = null
        }
    }, [reducedMotion])

    useEffect(() => {
        if (firstThemeRun.current) {
            firstThemeRun.current = false

            return
        }

        const to = isDark ? 1 : 0
        if (nightAlphaRef.current === to) {
            fadeRef.current = null
            return
        }
        if (reducedMotion) {
            nightAlphaRef.current = to
            requestFrameRef.current?.()

            return
        }

        fadeRef.current = {start: performance.now(), from: nightAlphaRef.current, to}
    }, [isDark, reducedMotion])

    return (
        <div aria-hidden className="absolute inset-0">
            <div className="sky-gradient-day absolute inset-0" />
            <div className="sky-gradient-night absolute inset-0" />
            <canvas
                ref={canvasRef}
                className="absolute inset-0 block h-full w-full"
                style={{WebkitTapHighlightColor: "transparent"}}
            />
        </div>
    )
}
