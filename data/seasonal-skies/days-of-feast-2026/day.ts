import type {DayVisitor} from "../../../lib/day-flight"

export const day = [
    {name: "feast-snowboarder", draw: drawSnowboarder},
    {name: "feast-gingerbread", draw: drawGingerbread},
] as const satisfies readonly DayVisitor[]

function drawSnowboarder(ctx: CanvasRenderingContext2D, t: number, phase: number) {
    const jump = Math.max(0, 1 - (t / 2.2) ** 2)
    const wind = 3.4 * t + phase
    const flutter = 3 * Math.sin(wind)
    const tip = 4 * Math.sin(wind - 1.5)
    const reach = 6 * jump
    ctx.translate(10 * t, 2 * t + 9 - 16 * jump)
    ctx.rotate(0.14 + jump * (0.36 * t - 0.24))

    ctx.beginPath()
    ctx.moveTo(-32, 14)
    ctx.quadraticCurveTo(-27, 18, -14, 18)
    ctx.lineTo(-15, 10)
    ctx.lineTo(-10, 5)
    ctx.lineTo(-14, 4)
    ctx.lineTo(-8, -5)
    ctx.lineTo(-18, 1 + reach)
    ctx.bezierCurveTo(-25, 5 + reach, -28, -2 + reach, -21, -5 + reach)
    ctx.lineTo(-6, -11)
    ctx.bezierCurveTo(-16, -18 + flutter, -23, -6 + tip, -35, -13 + tip)
    ctx.lineTo(-30, -16 + tip)
    ctx.lineTo(-35, -23 + tip)
    ctx.bezierCurveTo(-24, -12 + tip, -15, -24 + flutter, 0, -14)
    ctx.quadraticCurveTo(-5, -21, 2, -25)
    ctx.bezierCurveTo(-3, -33, 9, -34, 7, -26)
    ctx.quadraticCurveTo(14, -26, 15, -17)
    ctx.lineTo(13, -17)
    ctx.quadraticCurveTo(13, -12, 9, -11)
    ctx.lineTo(17, -7 - reach)
    ctx.bezierCurveTo(24, -11 - reach, 25, -3 - reach, 19, -2 - reach)
    ctx.lineTo(6, -5)
    ctx.lineTo(5, 1)
    ctx.quadraticCurveTo(18, 3, 14, 9)
    ctx.lineTo(11, 15)
    ctx.quadraticCurveTo(16, 15, 16, 18)
    ctx.quadraticCurveTo(27, 18, 33, 12)
    ctx.quadraticCurveTo(32, 22, 17, 22)
    ctx.lineTo(-17, 22)
    ctx.quadraticCurveTo(-30, 22, -32, 14)
    ctx.moveTo(-8, 13)
    ctx.lineTo(-2, 6)
    ctx.lineTo(7, 8)
    ctx.lineTo(4, 18)
    ctx.lineTo(-4, 18)
    ctx.quadraticCurveTo(-4, 15, -8, 15)
    ctx.moveTo(3, -19)
    ctx.lineTo(11, -20)
    ctx.quadraticCurveTo(8, -13, 3, -19)
    ctx.fill("evenodd")

    ctx.globalAlpha *= 1 - jump
    ctx.beginPath()
    for (let i = 0; i < 5; i++) {
        const age = (t + 8 + 0.2 * i) % 1
        const x = -20 - 23 * age
        const y = 21 - (8 + 5 * Math.sin(i + phase)) * Math.sin(age * Math.PI) + 7 * age
        const radius = 2.4 * (1 - age)
        ctx.moveTo(x + radius, y)
        ctx.arc(x, y, radius, 0, Math.PI * 2)
    }
    ctx.fill()
}

function drawGingerbread(ctx: CanvasRenderingContext2D, t: number, phase: number) {
    const sway = 1.3 * t + phase
    const turn = Math.min(1, Math.max(0, (t + 3.6) / 3.8))
    ctx.translate(5 * t + 6 * Math.sin(sway), -7 * t + 5 * Math.cos(sway))
    ctx.rotate(Math.PI * (1 - Math.cos(turn * Math.PI)) + 0.32 * Math.sin(sway))
    ctx.beginPath()
    for (const side of [-1, 1]) {
        ctx.save()
        ctx.scale(side, 1)
        ctx.moveTo(0, -30)
        ctx.bezierCurveTo(13, -30, 15, -16, 8, -10)
        ctx.lineTo(19, -13)
        ctx.bezierCurveTo(28, -15, 31, -4, 23, -1)
        ctx.lineTo(12, 3)
        ctx.quadraticCurveTo(9, 5, 17, 17)
        ctx.bezierCurveTo(23, 26, 12, 32, 7, 25)
        ctx.quadraticCurveTo(1, 14, 0, 14)
        ctx.moveTo(6.8, -21)
        ctx.arc(4.5, -21, 2.3, 0, 2 * Math.PI)
        ctx.moveTo(15, -10)
        ctx.quadraticCurveTo(21, -8, 19, -1)
        ctx.quadraticCurveTo(15, -5, 15, -10)
        ctx.moveTo(5.5, 18)
        ctx.quadraticCurveTo(11, 18, 14, 14)
        ctx.quadraticCurveTo(13, 22, 5.5, 18)
        ctx.restore()
    }
    ctx.moveTo(-6, -16)
    ctx.quadraticCurveTo(0, -13, 6, -16)
    ctx.quadraticCurveTo(0, -7, -6, -16)
    for (const y of [-4, 5]) {
        ctx.moveTo(2.4, y)
        ctx.arc(0, y, 2.4, 0, 2 * Math.PI)
    }
    ctx.fill("evenodd")
}
