export interface DayVisitor {
    name: string
    draw: (ctx: CanvasRenderingContext2D, t: number, phase: number) => void
}

export const dayVisitors: readonly DayVisitor[] = [
    {name: "manta", draw: drawManta},
    {name: "butterflies", draw: drawButterflies},
    {name: "jellyfish", draw: drawJellyfish},
    {name: "turtle", draw: drawTurtle},
    {name: "koi", draw: drawKoiPair},
    {name: "boat", draw: drawPaperBoat},
    {name: "crab", draw: drawCrab},
]

export interface DayFlight {
    visitor: DayVisitor
    x: number
    y: number
    scale: number
    phase: number
}

export const FLIGHT_SECONDS = 16

function drawManta(ctx: CanvasRenderingContext2D, t: number, phase: number) {
    const beat = 1.45 * t + phase
    const left = Math.sin(beat)
    const right = Math.sin(beat + 0.42)
    const tail = 8 * Math.sin(beat - 1.8)
    const tip = 11 * Math.sin(beat - 2.9)

    ctx.translate(-9 * t + 4 * Math.sin(0.7 * t), -10 * t + 1.5 * Math.sin(beat))
    ctx.rotate(-0.64 + 0.19 * Math.sin(t * 0.7))
    ctx.beginPath()
    ctx.moveTo(-3, -10)
    ctx.lineTo(-5, -15)
    ctx.lineTo(-7, -10)
    ctx.bezierCurveTo(-15, -10, -25, -3 + 7 * left, -36 + 5 * left * left, -1 + 11 * left)
    ctx.bezierCurveTo(-24, 5 + 7 * left, -16, 2, -10, 7)
    ctx.quadraticCurveTo(-4, 12, -1.6, 12)
    ctx.bezierCurveTo(-1.3, 22, tail - 1.2, 30, tip, 43)
    ctx.bezierCurveTo(tail + 1.2, 30, 1.3, 22, 1.6, 12)
    ctx.quadraticCurveTo(4, 12, 10, 7)
    ctx.bezierCurveTo(16, 2, 24, 5 + 7 * right, 36 - 5 * right * right, -1 + 11 * right)
    ctx.bezierCurveTo(25, -3 + 7 * right, 15, -10, 7, -10)
    ctx.lineTo(5, -15)
    ctx.lineTo(3, -10)
    ctx.closePath()
    ctx.moveTo(0, -4)
    ctx.lineTo(2.5, 0)
    ctx.lineTo(0, 5)
    ctx.lineTo(-2.5, 0)
    ctx.closePath()
    ctx.fill("evenodd")
}

function drawButterfly(ctx: CanvasRenderingContext2D, t: number, size: number) {
    const flap = 0.65 + 0.35 * Math.cos(8 * t + Math.sin(t * 2))
    ctx.save()
    ctx.translate(18 * Math.sin(t * 0.95), 9 * Math.cos(t * 1.9) + 3 * Math.sin(t * 4))
    ctx.rotate(0.55 * Math.cos(t * 0.95))
    ctx.scale(size * flap, size)
    ctx.beginPath()
    for (const side of [-1, 1]) {
        ctx.moveTo(0, -1)
        ctx.bezierCurveTo(4 * side, -8, 14 * side, -13, 13 * side, -8)
        ctx.quadraticCurveTo(12 * side, -1, 7 * side, 1)
        ctx.bezierCurveTo(12 * side, 7, 4 * side, 13, 0, 3)
    }
    ctx.fill()
    ctx.restore()
}

function drawButterflies(ctx: CanvasRenderingContext2D, t: number, phase: number) {
    ctx.translate(-3 * t, -13 * t)
    drawButterfly(ctx, t + phase, 1)
    ctx.translate(14, 28)
    drawButterfly(ctx, 1.16 * t + phase + 2.4, 0.76)
}

function drawJellyfish(ctx: CanvasRenderingContext2D, t: number, phase: number) {
    const beat = 2.2 * t + phase
    const sway = 0.6 * t + phase
    const squeeze = Math.cos(beat + 0.55)
    const bell = 22 - 3 * squeeze
    const top = -19 - 2 * squeeze
    ctx.translate(-3 * t + 6 * Math.sin(sway), -10 * t - 3.9 * Math.sin(beat) - 6)
    ctx.rotate(0.12 * Math.cos(sway))
    ctx.beginPath()
    ctx.moveTo(-bell, 0)
    ctx.bezierCurveTo(-bell + 3, top * 1.35, bell - 3, top * 1.35, bell, 0)
    for (const strand of [1, 0, -1]) {
        const x = strand * bell * 2 / 3
        const wave = 1.6 * t + phase + strand
        const spread = x + 4 * strand
        const bend = spread + 6 * Math.sin(wave)
        const tip = spread + 5 * Math.sin(wave - 1.6)
        const length = 33 - 8 * Math.abs(strand) + 2 * Math.sin(beat - 0.8)
        ctx.quadraticCurveTo(x + bell / 4, 2.5, x + 1.5, 2.5)
        ctx.bezierCurveTo(bend + 1.5, 11, tip + 1, length - 13, tip + 1.5, length - 8)
        ctx.bezierCurveTo(tip + 2, length - 5, tip + 4, length - 2, tip, length + 2)
        ctx.bezierCurveTo(tip - 4, length - 2, tip - 2, length - 5, tip - 1.5, length - 8)
        ctx.bezierCurveTo(tip - 1, length - 13, bend - 1.5, 11, x - 1.5, 2.5)
        ctx.quadraticCurveTo(x - bell / 4, 2.5, x - bell / 3, 0)
    }
    ctx.moveTo(-14, -7)
    ctx.quadraticCurveTo(-9, top + 1, 3, top + 4)
    ctx.quadraticCurveTo(-6, top + 5, -14, -7)
    ctx.fill("evenodd")
}

function drawTurtle(ctx: CanvasRenderingContext2D, t: number, phase: number) {
    const beat = 1.85 * t + phase
    const heading = 0.55 * t + phase
    const glide = 8.5 * t + 1.6 * Math.sin(beat)
    const sway = 4 * Math.sin(heading)
    ctx.translate(glide + sway, -glide + sway)
    ctx.rotate(Math.PI / 4 + 0.24 * Math.cos(heading))
    ctx.beginPath()
    for (const side of [-1, 1]) {
        const paddle = beat + 0.18 * side
        const reach = Math.sin(paddle)
        const tipX = 31 - 5 * reach ** 2
        const tipY = -5 + 15 * reach
        const heel = 16 + 2 * Math.sin(paddle - 1)
        ctx.save()
        ctx.scale(side, 1)
        ctx.moveTo(0, -25)
        ctx.bezierCurveTo(6, -25, 6, -19, 3.5, -15)
        ctx.quadraticCurveTo(7, -14, 10, -11)
        ctx.bezierCurveTo(18, -16, 24, tipY - 6, tipX, tipY)
        ctx.bezierCurveTo(tipX - 2, tipY + 4, 19, -5, 13, -4)
        ctx.quadraticCurveTo(15, 4, 10, 10)
        ctx.bezierCurveTo(14, 11, heel + 1, 16, heel, 20)
        ctx.quadraticCurveTo(10, 20, 7, 14)
        ctx.quadraticCurveTo(4, 17, 0, 18)
        ctx.restore()
    }
    ctx.moveTo(0, -8)
    ctx.lineTo(4, -1)
    ctx.lineTo(0, 6)
    ctx.lineTo(-4, -1)
    ctx.fill("evenodd")
}

function drawKoi(ctx: CanvasRenderingContext2D, t: number, phase: number, size: number) {
    const drift = 5
    const rise = 10
    const sway = 17
    const turnRate = 0.63
    const turn = turnRate * t + phase
    const beat = 3.45 * t + phase
    const tail = 3.4 * Math.sin(beat)
    const tip = 7 * Math.sin(beat - 0.8)
    ctx.save()
    ctx.translate(drift * t + sway * Math.sin(turn), -rise * t)
    ctx.rotate(Math.atan2(drift + sway * turnRate * Math.cos(turn), rise))
    ctx.scale(size, size)
    ctx.beginPath()
    for (const side of [-1, 1]) {
        ctx.moveTo(0, -15)
        ctx.quadraticCurveTo(5 * side, -15, 5.5 * side, -6)
        ctx.quadraticCurveTo(10 * side, -4, 10 * side, 2)
        ctx.lineTo(5 * side, -1)
        ctx.bezierCurveTo(4.8 * side, 4, tail + 1.7 * side, 7, tail + 1.7 * side, 12)
        ctx.bezierCurveTo(tail + 2.5 * side, 16, tip + 8 * side, 17, tip + 7 * side, 25)
        ctx.quadraticCurveTo(tip + 2 * side, 23, tip, 19)
    }
    ctx.fill()
    ctx.restore()
}

function drawKoiPair(ctx: CanvasRenderingContext2D, t: number, phase: number) {
    ctx.translate(0, -18)
    drawKoi(ctx, t, phase, 1)
    ctx.translate(-5, 37)
    drawKoi(ctx, t * 1.09, phase + 2.7, 0.83)
}

function drawPaperBoat(ctx: CanvasRenderingContext2D, t: number, phase: number) {
    const swell = 1.45 * t + phase
    const bob = Math.sin(swell)
    const fold = 2.5 * Math.sin(0.55 * swell)
    ctx.translate(7 * t + 2 * bob, -2 * t + 3 * bob)
    ctx.save()
    ctx.rotate(0.1 * Math.cos(swell) + 0.035 * Math.sin(2.4 * t))
    ctx.beginPath()
    ctx.moveTo(-28, -8)
    ctx.lineTo(fold - 2, -2)
    ctx.lineTo(-12, 8)
    ctx.closePath()
    ctx.moveTo(-8, 8)
    ctx.lineTo(fold + 2, -2)
    ctx.lineTo(28, -8)
    ctx.lineTo(15, 8)
    ctx.closePath()
    ctx.moveTo(-11 + fold, -7)
    ctx.lineTo(1 + fold, -20)
    ctx.lineTo(12 + fold, -7)
    ctx.lineTo(fold, -4.5)
    ctx.fill()
    ctx.restore()
    ctx.globalAlpha *= 0.64
    ctx.beginPath()
    for (const side of [-1, 1]) {
        const ripple = side * 16 - 4 * Math.sin(swell + side)
        const y = 13 + 1.5 * Math.cos(swell + side)
        ctx.moveTo(ripple - 11, y)
        ctx.quadraticCurveTo(ripple, y + 4, ripple + 11, y)
        ctx.quadraticCurveTo(ripple, y, ripple - 11, y)
    }
    ctx.fill()
}

function drawCrab(ctx: CanvasRenderingContext2D, t: number, phase: number) {
    const step = 7 * t + phase
    const sinceTakeoff = t + 1
    const run = Math.min(0, sinceTakeoff)
    const flip = Math.min(1, Math.max(0, sinceTakeoff / 1.8))
    const roll = Math.PI * (0.5 - 0.5 * Math.cos(Math.PI * flip))
    const skitter = 9 * run + 3 * Math.sin(2.7 * run) - 4
    const hop = 15 * Math.sin(Math.PI * flip)
    const wriggle = 2 * Math.sin(1.7 * t + phase)
    ctx.translate(skitter + (12 + wriggle) * flip, -1.4 * run - hop + 0.85 * Math.cos(step))
    ctx.rotate(roll + 0.055 * Math.sin(step * 0.5))
    ctx.beginPath()
    for (const side of [-1, 1]) {
        const claw = 2.5 * Math.sin(3 * t + phase + side)
        ctx.save()
        ctx.scale(side, 1)
        ctx.moveTo(0, -9)
        ctx.quadraticCurveTo(9, -11, 14, -5)
        ctx.lineTo(18, -9 + claw)
        ctx.quadraticCurveTo(15, -13 + claw, 20, -18 + claw)
        ctx.lineTo(22, -13 + claw)
        ctx.lineTo(27, -17 + claw)
        ctx.quadraticCurveTo(28, -9 + claw, 21, -8 + claw)
        ctx.lineTo(16, -2)
        for (let leg = 0; leg < 3; leg++) {
            const kick = Math.sin(step + leg * 2.6 + side)
            const knee = 23 - 5.6 * leg + 0.85 * kick
            const y = 1 + 4 * leg
            ctx.lineTo(knee, y)
            ctx.lineTo(knee + 1.6 * kick, y + 7 + 1.6 * kick)
            ctx.quadraticCurveTo(knee - 1, y + 3, knee - 2.5, y + 2.5)
            ctx.lineTo(14 - 4.5 * leg, y + 1.8)
            if (leg < 2) ctx.lineTo(13 - 4.5 * leg, y + 3.5)
        }
        ctx.lineTo(0, 10)
        ctx.moveTo(7, -2)
        ctx.ellipse(5, -2, 2, 3, 0, 0, Math.PI * 2)
        ctx.restore()
    }
    ctx.fill("evenodd")
}

export function drawDayFlight(ctx: CanvasRenderingContext2D, flight: DayFlight, elapsed: number, visibility: number) {
    const t = elapsed - FLIGHT_SECONDS / 2
    const direction = flight.x < ctx.canvas.width / 2 ? 1 : -1
    ctx.save()
    // Only the soft shadow lands on the bubbles, revealing the blue gradient underneath.
    const sourceX = -128
    ctx.globalCompositeOperation = "destination-out"
    ctx.globalAlpha = 0.58 * visibility
    ctx.shadowColor = "#000"
    ctx.shadowBlur = 1.8 * flight.scale
    ctx.shadowOffsetX = flight.x - sourceX
    ctx.translate(sourceX, flight.y)
    ctx.scale(direction * flight.scale, flight.scale)
    flight.visitor.draw(ctx, t, flight.phase)
    ctx.restore()
}
