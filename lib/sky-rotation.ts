export function pick<T>(choices: readonly T[]): T {
    return choices[Math.floor(Math.random() * choices.length)]
}

export function createSkyRotation<T>(subjects: readonly T[]) {
    const remaining = new Set(subjects)
    let previous: T | undefined

    return () => {
        if (!remaining.size) {
            for (const subject of subjects) remaining.add(subject)
        }
        const next = pick([...remaining].filter(subject => subject !== previous))
        remaining.delete(next)
        previous = next
        return next
    }
}
