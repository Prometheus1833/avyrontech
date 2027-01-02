import { memo, useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { detectTier } from "@/lib/stage/capability";
export const Relief = memo(function Relief({ ro }: { ro: boolean }) {
  const ref = useRef<SVGSVGElement>(null);
  const [visible, show] = useState(false),
    [paused, pause] = useState(false);
  useEffect(() => {
    const svg = ref.current;
    if (!svg) return;
    const io = new IntersectionObserver(([entry]) =>
      show(entry.isIntersecting),
    );
    const timer = setTimeout(() => {
      if (["standard", "ultra"].includes(detectTier())) io.observe(svg);
    }, 1800);
    return () => {
      clearTimeout(timer);
      io.disconnect();
    };
  }, []);
  return (
    <>
      <svg
        className={"terrain " + (visible && !paused ? "moving" : "")}
        ref={ref}
        aria-hidden="true"
        viewBox="0 0 1450 820"
        preserveAspectRatio="xMaxYMid slice"
      >
        <defs>
          <linearGradient id="tide">
            <stop stopColor="#0d3d4d" stopOpacity="0" />
            <stop offset=".35" stopColor="#15898f" />
            <stop offset=".61" stopColor="#64ffe8" />
            <stop offset=".76" stopColor="#cffcf1" />
            <stop offset=".84" stopColor="#ffba78" />
            <stop offset="1" stopColor="#bd6f44" />
          </linearGradient>
          <radialGradient id="bloom">
            <stop stopColor="#62ffdd" stopOpacity=".4" />
            <stop offset="1" stopColor="#00b6a6" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="amber">
            <stop stopColor="#ffd48c" stopOpacity=".4" />
            <stop offset="1" stopColor="#f69256" stopOpacity="0" />
          </radialGradient>
          <filter id="glow" x="-30%" y="-50%" width="160%" height="200%">
            <feGaussianBlur stdDeviation="7" />
          </filter>
        </defs>
        <ellipse cx="1065" cy="450" rx="480" ry="260" fill="url(#bloom)" />
        <ellipse cx="1310" cy="310" rx="210" ry="215" fill="url(#amber)" />
        <g fill="none" stroke="url(#tide)">
          {Array.from({ length: 104 }, (_, i) => {
            const t = i / 103,
              y = t * 345;
            const d = [
              "M",
              170,
              585 + y,
              "C",
              470,
              720 + y * 0.6,
              610,
              394 + y,
              787,
              456 + y * 0.88,
              "S",
              987 + t * 140,
              462 - y * 0.36,
              1108 + t * 222,
              289 + y * 0.56,
              "S",
              1358,
              440 + y,
              1580,
              182 + y * 0.4,
            ]
              .map((x) => (typeof x === "number" ? Math.round(x) : x))
              .join(" ");
            return (
              <path
                key={i}
                d={d}
                strokeWidth={i % 13 === 0 ? 1.2 : 0.69}
                opacity={0.69 - t * 0.59}
              />
            );
          })}
          {Array.from({ length: 42 }, (_, i) => (
            <path
              key={i}
              opacity={0.11 + i * 0.003}
              strokeWidth=".75"
              d={`M380 ${550 + i * 7} Q700 ${260 + i * 14} 932 ${493 + i * 5} T1520 ${270 + i * 10}`}
            />
          ))}
          <g className="beam">
            {[7, 1.8].map((w) => (
              <path
                key={w}
                strokeWidth={w}
                filter={w === 7 ? "url(#glow)" : undefined}
                d="M170 656 C470 768 610 469 787 523 S1015 436 1152 328 S1358 514 1580 212"
              />
            ))}
          </g>
        </g>
        {Array.from({ length: 76 }, (_, i) => (
          <circle
            key={i}
            cx={815 + ((i * 127) % 644)}
            cy={175 + ((i * 47) % 365)}
            fill={i % 4 ? "#95ffed" : "#ffbd84"}
            r={i % 6 === 0 ? 1.7 : 0.8}
            opacity={0.26 + (i % 7) * 0.07}
          />
        ))}
      </svg>
      {visible && (
        <button
          className="pause"
          aria-label={
            paused
              ? ro
                ? "Reia animația"
                : "Play motion"
              : ro
                ? "Pauză animație"
                : "Pause motion"
          }
          onClick={() => pause(!paused)}
        >
          {paused ? <Play /> : <Pause />}
        </button>
      )}
    </>
  );
});
