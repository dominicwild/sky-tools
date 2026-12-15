import type {ReactElement, ReactNode} from "react";

interface EffectRecord {
    deps: readonly unknown[] | undefined;
    cleanup: (() => void) | undefined;
}

export interface ReactHookHarness {
    hooks: {
        useState: <T>(initial?: T | (() => T)) => [T, (next: T | ((prev: T) => T)) => void];
        useRef: <T>(initial: T) => {current: T};
        useMemo: <T>(factory: () => T) => T;
        useCallback: <T>(fn: T) => T;
        useEffect: (effect: () => void | (() => void), deps?: readonly unknown[]) => void;
        startTransition: (callback: () => void) => void;
    };
    transitionCount: () => number;
    isInTransition: () => boolean;
    render: <T>(renderFn: () => T) => T;
    unmount: () => void;
    reset: () => void;
}

function depsChanged(prev: readonly unknown[] | undefined, next: readonly unknown[] | undefined): boolean {
    if (prev === undefined || next === undefined || prev.length !== next.length) {
        return true;
    }

    return prev.some((value, index) => !Object.is(value, next[index]));
}

export function createReactHookHarness(): ReactHookHarness {
    const states: unknown[] = [];
    const refs: {current: unknown}[] = [];
    const effects: EffectRecord[] = [];
    let pendingEffects: Array<{index: number; effect: () => void | (() => void); deps: readonly unknown[] | undefined}> = [];
    let stateIndex = 0;
    let refIndex = 0;
    let effectIndex = 0;
    let transitions = 0;
    let inTransitionDepth = 0;

    return {
        hooks: {
            useState<T>(initial?: T | (() => T)): [T, (next: T | ((prev: T) => T)) => void] {
                const index = stateIndex++;
                if (!(index in states)) {
                    states[index] = typeof initial === "function" ? (initial as () => T)() : initial;
                }
                const setState = (next: T | ((prev: T) => T)) => {
                    const current = states[index] as T;
                    states[index] = typeof next === "function" ? (next as (prev: T) => T)(current) : next;
                };
                return [states[index] as T, setState];
            },
            useRef<T>(initial: T): {current: T} {
                const index = refIndex++;
                if (!(index in refs)) {
                    refs[index] = {current: initial};
                }
                return refs[index] as {current: T};
            },
            useMemo<T>(factory: () => T): T {
                return factory();
            },
            useCallback<T>(fn: T): T {
                return fn;
            },
            useEffect(effect: () => void | (() => void), deps?: readonly unknown[]): void {
                const index = effectIndex++;
                pendingEffects.push({index, effect, deps});
            },
            startTransition(callback: () => void): void {
                transitions += 1;
                inTransitionDepth += 1;
                try {
                    callback();
                } finally {
                    inTransitionDepth -= 1;
                }
            },
        },
        transitionCount(): number {
            return transitions;
        },
        isInTransition(): boolean {
            return inTransitionDepth > 0;
        },
        render<T>(renderFn: () => T): T {
            stateIndex = 0;
            refIndex = 0;
            effectIndex = 0;
            pendingEffects = [];

            const result = renderFn();

            for (const pending of pendingEffects) {
                const existing = effects[pending.index];
                if (!existing || depsChanged(existing.deps, pending.deps)) {
                    existing?.cleanup?.();
                    const cleanup = pending.effect();
                    effects[pending.index] = {
                        deps: pending.deps,
                        cleanup: typeof cleanup === "function" ? cleanup : undefined,
                    };
                }
            }

            return result;
        },
        unmount(): void {
            for (const record of effects) {
                record?.cleanup?.();
            }
            effects.length = 0;
        },
        reset(): void {
            for (const record of effects) {
                record?.cleanup?.();
            }
            states.length = 0;
            refs.length = 0;
            effects.length = 0;
            pendingEffects = [];
            transitions = 0;
            inTransitionDepth = 0;
        },
    };
}

function isReactElement(node: ReactNode): node is ReactElement<Record<string, unknown>> {
    return typeof node === "object" && node !== null && "type" in node && "props" in node;
}

export function findElements(
    node: ReactNode,
    predicate: (element: ReactElement<Record<string, unknown>>) => boolean,
): ReactElement<Record<string, unknown>>[] {
    const matches: ReactElement<Record<string, unknown>>[] = [];

    function visit(current: ReactNode): void {
        if (Array.isArray(current)) {
            for (const item of current) {
                visit(item);
            }
            return;
        }

        if (!isReactElement(current)) {
            return;
        }

        if (predicate(current)) {
            matches.push(current);
        }

        const children = current.props.children as ReactNode;
        if (children !== undefined) {
            visit(children);
        }
    }

    visit(node);
    return matches;
}
