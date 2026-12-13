"use client"

import {type CSSProperties, useEffect, useState} from "react"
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
        x: seededValue(i, 12) * 10 - 5,
        duration: 3 + seededValue(i, 13) * 2,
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
    const [showStars, setShowStars] = useState(false)

    useEffect(() => {
        const timer = setTimeout(() => {
            setShowStars(true)
        }, 1000)

        return () => clearTimeout(timer)
    }, [])

    const handleSearch = () => {
        setIsSearching(true)
        setTimeout(() => {
            window.location.href = "/"
        }, 2000)
    }

    return (
        <div
            className="relative z-10 min-h-screen flex flex-col items-center justify-center p-4 bg-gradient-to-b from-emerald-800 to-emerald-950 overflow-hidden">
            <div className="absolute inset-0 overflow-hidden">
                {trees.map((tree, i) => (
                    <div
                        key={`tree-${i}`}
                        className="absolute bottom-0 bg-emerald-900/60 rounded-t-full blur-sm"
                        style={{
                            width: tree.width,
                            height: tree.height,
                            left: tree.left,
                            zIndex: 1,
                            animation: `sky-tree-rise 1.2s ease-out ${0.1 * i}s both`,
                        }}
                    />
                ))}

                {showStars &&
                    stars.map((star, i) => (
                        <div
                            key={`star-${i}`}
                            className="absolute rounded-full bg-yellow-100"
                            style={{
                                width: star.size,
                                height: star.size,
                                left: star.left,
                                top: star.top,
                                animation: `sky-star-twinkle ${star.duration}s ease-in-out ${star.delay}s infinite`,
                            }}
                        />
                    ))}
            </div>

            <div
                className="sky-animate-fade-up relative z-10 max-w-md w-full bg-emerald-950/30 backdrop-blur-md rounded-2xl p-8 flex flex-col items-center shadow-xl border border-emerald-700/30"
            >
                <div
                    className="absolute top-[-100px] left-1/2 -translate-x-1/2 w-64 h-64 bg-gradient-to-b from-orange-300/0 via-orange-300/30 to-orange-400/50 blur-md"
                    style={{
                        clipPath: "polygon(50% 0%, 0% 100%, 100% 100%)",
                        animation: "sky-beam-pulse 4s ease-in-out infinite",
                    }}
                />

                <div className="sky-animate-fade-scale relative w-48 h-48 mb-6">
                    <img
                        src="/danger.webp"
                        alt="Sky character looking at light"
                        width={200}
                        height={200}
                        className="h-full w-full object-contain"
                    />

                    {particles.map((particle, i) => (
                        <div
                            key={`particle-${i}`}
                            className="absolute rounded-full bg-red-600"
                            style={{
                                width: particle.size,
                                height: particle.size,
                                top: particle.top,
                                left: particle.left,
                                filter: "blur(1px)",
                                ["--particle-x"]: `${particle.x}px`,
                                animation: `sky-particle-drift ${particle.duration}s ease-in-out ${particle.delay}s infinite`,
                            } as CSSProperties}
                        />
                    ))}
                </div>

                <h1
                    className="sky-animate-fade-up text-3xl font-bold text-white text-center mb-2 text-shadow"
                    style={{animationDelay: "200ms"}}
                >
                    Path Not Found
                </h1>

                <h2
                    className="sky-animate-fade-up text-xl text-orange-200 text-center mb-4"
                    style={{animationDelay: "300ms"}}
                >
                    This realm doesn&apos;t exist, Sky child
                </h2>

                <p
                    className="sky-animate-fade-up text-white/80 text-center mb-8"
                    style={{animationDelay: "400ms"}}
                >
                    The light you seek is elsewhere. Let&apos;s find our way back home.
                </p>

                {isSearching ? (
                    <div key="searching-portal" className="sky-animate-fade-scale relative">
                        <div
                            className="w-48 h-14 flex items-center justify-center relative"
                            style={{animation: "sky-spin-slow 8s linear infinite"}}
                        >
                            <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full">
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

                            <span
                                className="relative z-10 text-white font-medium text-sm"
                                style={{animation: "sky-pulse-text 1.5s ease-in-out infinite"}}
                            >
                                Searching...
                            </span>
                        </div>
                    </div>
                ) : (
                    <button
                        key="home-portal"
                        type="button"
                        onClick={handleSearch}
                        className="sky-animate-fade-scale relative w-48 h-14 flex items-center justify-center cursor-pointer transition-transform duration-200 hover:scale-105 active:scale-95"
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

                <div
                    className="sky-animate-fade-in mt-8 text-white/60 text-sm"
                    style={{animationDelay: "1000ms"}}
                >
                    <Link href="/" className="hover:text-white transition-colors">
                        Return to the light
                    </Link>
                </div>
            </div>
        </div>
    )
}
