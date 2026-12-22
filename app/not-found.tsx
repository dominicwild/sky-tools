"use client"

import {useState, useEffect} from "react"
import Link from "next/link"

const seededValue = (index: number, salt: number) => ((index * 37 + salt * 17) % 100) / 100

const trees = Array.from({length: 8}, (_, i) => ({
    width: `${seededValue(i, 1) * 100 + 50}px`,
    height: `${seededValue(i, 2) * 200 + 100}px`,
    left: `${i * 12 + seededValue(i, 3) * 5}%`,
}))

const stars = Array.from({length: 30}, (_, i) => {
    const size = seededValue(i, 4) * 3 + 1

    return {
        size: `${size}px`,
        left: `${seededValue(i, 5) * 100}%`,
        top: `${seededValue(i, 6) * 40}%`,
        duration: 3 + seededValue(i, 7) * 3,
        delay: seededValue(i, 8) * 2,
    }
})

const particles = Array.from({length: 8}, (_, i) => {
    const size = seededValue(i, 9) * 4 + 2

    return {
        size: `${size}px`,
        top: `${30 + seededValue(i, 10) * 40}%`,
        left: `${30 + seededValue(i, 11) * 40}%`,
        delay: seededValue(i, 14) * 2,
    }
})

function PortalGradient() {
    return (
        <defs>
            <radialGradient id="portalGradient" cx="50%" cy="50%" r="50%" fx="50%" fy="50%">
                <stop offset="0%" stopColor="#fbbf24"/>
                <stop offset="70%" stopColor="#f97316"/>
                <stop offset="100%" stopColor="#ea580c"/>
            </radialGradient>
        </defs>
    )
}

export default function NotFoundPage() {
    const [isSearching, setIsSearching] = useState(false)

    useEffect(() => {
        if (!isSearching) {
            return
        }

        const timer = setTimeout(() => {
            window.location.href = "/"
        }, 2000)

        return () => clearTimeout(timer)
    }, [isSearching])

    return (
        <div
            className="relative z-10 min-h-screen flex flex-col items-center justify-center p-4 bg-gradient-to-b from-emerald-800 to-emerald-950 overflow-hidden">
            <div className="absolute inset-0 overflow-hidden">
                {trees.map((tree, i) => (
                    <div
                        key={`tree-${i}`}
                        className="absolute bottom-0 bg-emerald-900/60 rounded-t-full blur-sm opacity-60"
                        style={{
                            width: tree.width,
                            height: tree.height,
                            left: tree.left,
                            zIndex: 1,
                        }}
                    />
                ))}

                {stars.map((star, i) => (
                    <div
                        key={`star-${i}`}
                        className="absolute rounded-full bg-yellow-100 animate-pulse"
                        style={{
                            width: star.size,
                            height: star.size,
                            left: star.left,
                            top: star.top,
                            animationDuration: `${star.duration}s`,
                            animationDelay: `${star.delay}s`,
                        }}
                    />
                ))}
            </div>

            <div className="relative z-10 max-w-md w-full bg-emerald-950/30 backdrop-blur-md rounded-2xl p-8 flex flex-col items-center shadow-xl border border-emerald-700/30">
                <div
                    className="absolute top-[-100px] left-1/2 transform -translate-x-1/2 w-64 h-64 bg-gradient-to-b from-orange-300/0 via-orange-300/30 to-orange-400/50 blur-md animate-pulse"
                    style={{clipPath: "polygon(50% 0%, 0% 100%, 100% 100%)"}}
                />

                <div className="relative w-48 h-48 mb-6">
                    <img
                        src="/danger.webp"
                        alt="Sky character looking at light"
                        width={200}
                        height={200}
                        className="object-contain w-full h-full"
                    />

                    {particles.map((particle, i) => (
                        <div
                            key={`particle-${i}`}
                            className="absolute rounded-full bg-red-600 animate-pulse"
                            style={{
                                width: particle.size,
                                height: particle.size,
                                top: particle.top,
                                left: particle.left,
                                filter: "blur(1px)",
                                animationDelay: `${particle.delay}s`,
                            }}
                        />
                    ))}
                </div>

                <h1 className="text-3xl font-bold text-white text-center mb-2 text-shadow">
                    Path Not Found
                </h1>

                <h2 className="text-xl text-orange-200 text-center mb-4">
                    This realm doesn&apos;t exist, Sky child
                </h2>

                <p className="text-white/80 text-center mb-8">
                    The light you seek is elsewhere. Let&apos;s find our way back home.
                </p>

                {isSearching ? (
                    <div className="relative">
                        <div className="w-48 h-14 flex items-center justify-center relative">
                            <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full animate-spin">
                                <circle
                                    cx="50"
                                    cy="50"
                                    r="30"
                                    fill="url(#portalGradient)"
                                    stroke="rgba(255, 255, 255, 0.5)"
                                    strokeWidth="2"
                                    strokeDasharray="10 5"
                                />
                                <PortalGradient/>
                            </svg>

                            <span className="relative z-10 text-white font-medium text-sm animate-pulse">
                                Searching...
                            </span>
                        </div>
                    </div>
                ) : (
                    <button
                        type="button"
                        onClick={() => setIsSearching(true)}
                        className="relative w-48 h-14 flex items-center justify-center cursor-pointer transition-transform duration-150 hover:scale-105 active:scale-95"
                    >
                        <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full">
                            <circle
                                cx="50"
                                cy="50"
                                r="30"
                                fill="url(#portalGradient)"
                                stroke="rgba(255, 255, 255, 0.5)"
                                strokeWidth="2"
                            />
                            <PortalGradient/>
                        </svg>

                        <span className="relative z-10 text-white font-medium">Go Home</span>
                    </button>
                )}

                <div className="mt-8 text-white/60 text-sm">
                    <Link href="/" className="hover:text-white transition-colors">
                        Return to the light
                    </Link>
                </div>
            </div>
        </div>
    )
}
