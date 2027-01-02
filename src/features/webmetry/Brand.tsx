import { useId } from "react";
export function Mark({
  id = "webmetry",
  size = 128,
}: {
  id?: string;
  size?: number;
}) {
  const tones = [
    ["#edfffa", "#68f7dc", "#1497ac", "#0e3963"],
    ["#26c8bc", "#0f6c88", "#093357", "#071734"],
    ["#ffffff", "#a2fff5", "#45bde2", "#2f5eab"],
    ["#fff7dd", "#ffb469", "#bc6637", "#693951"],
  ];
  const paint = (i: number) => "url(#" + id + i + ")";
  return (
    <svg
      className="mark"
      aria-hidden="true"
      viewBox="0 0 128 112"
      width={size}
      height={(size * 112) / 128}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        {tones.map((tone, i) => (
          <linearGradient
            key={i}
            id={id + i}
            x1={i === 1 ? "80%" : "0%"}
            y1="0%"
            x2="46%"
            y2="100%"
          >
            {tone.map((c, j) => (
              <stop
                key={j}
                stopColor={c}
                offset={["0", "0.33", "0.76", "1"][j]}
              />
            ))}
          </linearGradient>
        ))}
      </defs>
      <g strokeLinejoin="round">
        <path
          fill={paint(1)}
          d="M4 23 25 14 47 67 64 32 77 37 88 64 105 19 124 23 93 98 82 103 64 68 48 101 36 96Z"
        />
        <path fill={paint(0)} d="M4 23 24 20 48 89 37 98Z" />
        <path fill={paint(2)} d="M4 23 18 12 33 12 24 20Z" />
        <path fill={paint(1)} d="M24 20 33 12 51 60 43 75Z" />
        <path fill={paint(0)} d="M37 98 58 38 68 29 73 47 49 98Z" />
        <path fill={paint(1)} d="M37 98 49 91 69 44 72 56 50 103Z" />
        <path fill={paint(2)} d="M58 38 68 29 95 87 82 103Z" />
        <path fill={paint(1)} d="M68 29 78 35 93 67 86 69Z" />
        <path fill={paint(0)} d="M82 103 100 23 124 16 93 98Z" />
        <path fill={paint(2)} d="M82 103 100 23 108 33Z" />
        <path fill={paint(3)} d="M99 19 106 6 125 6 120 12Z" />
        <path
          fill="none"
          stroke="#dcfff8"
          strokeWidth="1.25"
          opacity=".8"
          d="M4 23 24 20 43 74 M37 98 58 38 68 29 88 72 M82 103 100 23 124 16"
        />
      </g>
    </svg>
  );
}
export function Logo() {
  const id = "w" + useId().replace(/[^a-z0-9]/gi, "");
  return (
    <span className="logo">
      <Mark id={id} size={50} />
      <span>
        Webmetry<small>by AVYRON</small>
      </span>
    </span>
  );
}
