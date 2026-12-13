"use client"

import {useEffect, useState} from "react"
import LoadingDots from "@/components/LoadingDots";

export default function ErrorPage({error, reset}: { error: Error & { digest?: string }; reset: () => void }) {
    const [isRetrying, setIsRetrying] = useState(false)

    useEffect(() => {
        console.error(error);
    }, [error])

    const handleRetry = () => {
        setIsRetrying(true)
        reset()
    }

    return (
        <div
            className="min-h-screen flex flex-col items-center justify-center p-4 sky-backdrop bg-opacity-80 overflow-hidden">
            <div
                className="sky-animate-fade-up relative z-10 max-w-md w-full bg-black/15 backdrop-blur-md rounded-2xl p-8 flex flex-col items-center shadow-xl border border-white/30"
            >
                <div
                    className="sky-animate-fade-scale relative w-48 h-48 mb-6 transition-transform duration-300 hover:scale-105 active:scale-105"
                >
                    <img
                        src="/oh-no-big.webp"
                        alt="Confused Sky character"
                        width={200}
                        height={200}
                        className="h-full w-full object-contain"
                    />

                    {Array.from({length: 5}).map((_, i) => (
                        <div
                            key={i}
                            className="absolute text-3xl text-sky-700 filter drop-shadow-md"
                            style={{
                                top: `-${20 + i * 10}px`,
                                left: `${40 + i * 15}px`,
                                transformOrigin: "center bottom",
                                animation: `sky-float-question ${4 + i * 0.5}s ease-in-out ${i * 0.4}s infinite`,
                            }}
                        >
                            ?
                        </div>
                    ))}
                </div>

                <h1 className="sky-animate-fade-up text-3xl font-bold text-white text-center mb-4 text-shadow">
                    Oh no! You broke it Sky kid.
                    <br/>
                    <span className="text-2xl mt-2 font-semibold inline-block">How&apos;d you do that!?</span>
                </h1>

                <p className="sky-animate-fade-up text-white/90 text-center mb-8" style={{animationDelay: "100ms"}}>
                    Don&apos;t worry, we can fix this together. Let&apos;s try again!
                </p>

                {isRetrying ? (
                    <div key="loading-button" className="sky-animate-fade-scale relative">
                        <div
                            className="w-48 h-14 flex items-center justify-center relative"
                            style={{animation: "sky-float-bob 1.5s ease-in-out infinite"}}
                        >
                            <svg viewBox="0 0 200 60" className="absolute inset-0 w-full h-full">
                                <path
                                    d="M 30,10 Q 40,0 60,10 Q 80,0 100,10 Q 120,0 140,10 Q 160,0 180,10 Q 190,20 180,30 Q 190,40 180,50 Q 160,60 140,50 Q 120,60 100,50 Q 80,60 60,50 Q 40,60 30,50 Q 20,40 30,30 Q 20,20 30,10 Z"
                                    fill="url(#cloudGradient)"
                                />
                                <defs>
                                    <linearGradient id="cloudGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                                        <stop offset="0%" stopColor="#7dd3fc"/>
                                        <stop offset="100%" stopColor="#38bdf8"/>
                                    </linearGradient>
                                </defs>
                            </svg>

                            <LoadingDots/>

                            {[0, 1, 2, 3, 4].map((i) => (
                                <div
                                    key={`sparkle-${i}`}
                                    className="absolute w-2 h-2 rounded-full bg-white"
                                    style={{
                                        left: `${20 + i * 30}%`,
                                        top: i % 2 === 0 ? "-10%" : "90%",
                                        animation: `${i % 2 === 0 ? "sky-sparkle-up" : "sky-sparkle-down"} 2s ease-in-out ${i * 0.3}s infinite`,
                                    }}
                                />
                            ))}

                            <span
                                className="sky-animate-fade-in absolute text-white font-medium text-sm bottom-[-24px] left-0 right-0 text-center"
                                style={{animationDelay: "500ms"}}
                            >
                                Fixing the sky...
                            </span>
                        </div>
                    </div>
                ) : (
                    <button
                        key="try-again-button"
                        type="button"
                        onClick={handleRetry}
                        className="sky-animate-fade-scale relative w-48 h-14 flex items-center justify-center cursor-pointer transition-transform duration-200 hover:scale-105 active:scale-95"
                    >
                        <svg viewBox="0 0 200 60" className="absolute inset-0 w-full h-full">
                            <path
                                d="M 30,10 Q 40,0 60,10 Q 80,0 100,10 Q 120,0 140,10 Q 160,0 180,10 Q 190,20 180,30 Q 190,40 180,50 Q 160,60 140,50 Q 120,60 100,50 Q 80,60 60,50 Q 40,60 30,50 Q 20,40 30,30 Q 20,20 30,10 Z"
                                fill="url(#cloudGradient)"
                                stroke="rgba(255, 255, 255, 0.5)"
                                strokeWidth="2"
                            />
                            <defs>
                                <linearGradient id="cloudGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                                    <stop offset="0%" stopColor="#7dd3fc"/>
                                    <stop offset="100%" stopColor="#38bdf8"/>
                                </linearGradient>
                            </defs>
                        </svg>

                        <span className="relative z-10 text-white font-medium">
                            Try Again
                        </span>
                    </button>
                )}
            </div>
        </div>
    )
}
