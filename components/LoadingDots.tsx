export default function LoadingDots() {
    return (
        <div className="relative z-10 flex items-center justify-center space-x-1">
            {[0, 1, 2].map((i) => (
                <div
                    key={i}
                    className="w-3 h-3 rounded-full bg-white loading-dot"
                    style={{animationDelay: `${i * 0.2}s`}}
                />
            ))}
        </div>
    )
}
