import { onePageGame } from "../types";
import { INK, Flower } from "../shared/cover-kit";
import { OrbitPage } from "./orbit-page";

export const bumble = onePageGame(
  {
    id: "orbit",
    name: "Bumble",
    tagline: "Loop each flower, then dart to the next.",
    description:
      "Your bee circles a flower until you tap; it darts off in a straight line and the next flower it reaches catches it. Climb the meadow before the bee tires.",
    status: "live",
    category: "action",
    minutes: "1–3 min",
  },
  { background: "#dfe6bf", Cover: BumbleCover },
  OrbitPage,
);

function BumbleCover() {
  return (
    <svg
      viewBox="0 0 100 80"
      className="absolute inset-0 size-full"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      {[
        [12, 70],
        [30, 58],
        [74, 72],
        [88, 50],
        [52, 18],
        [8, 30],
      ].map(([x, y], i) => (
        <path
          key={i}
          d={`M${x! - 2} ${y! - 4} L${x} ${y} L${x! + 0.6} ${y! - 4.6} M${x} ${y} L${x! + 2.4} ${y! - 3.2}`}
          stroke="#b9c88d"
          strokeWidth={0.9}
          strokeLinecap="round"
          fill="none"
        />
      ))}
      <circle
        cx={30}
        cy={52}
        r={17}
        fill="none"
        stroke={INK}
        strokeOpacity={0.25}
        strokeWidth={0.7}
      />
      <path
        d="M44 44 L66 27"
        stroke={INK}
        strokeOpacity={0.45}
        strokeWidth={0.8}
        strokeDasharray="1.4 1.8"
        strokeLinecap="round"
      />
      <g className="origin-[30px_52px] transition-transform duration-700 group-hover:rotate-12">
        <Flower
          x={30}
          y={52}
          r={9}
          petal="#fbf6ea"
          heart="#f2b33d"
          petals={7}
        />
      </g>
      <Flower x={70} y={24} r={7} petal="#f4a3ad" heart="#e2583e" turn={15} />
      <Flower
        x={84}
        y={64}
        r={4.5}
        petal="#9db8e3"
        heart="#f2b33d"
        petals={5}
      />
      <g transform="translate(45 43) rotate(-38)">
        <ellipse
          cx={-1}
          cy={-4}
          rx={3.6}
          ry={2}
          fill="#fff"
          stroke={INK}
          strokeWidth={0.8}
          transform="rotate(-25)"
        />
        <ellipse
          cx={-1}
          cy={4}
          rx={3.6}
          ry={2}
          fill="#fff"
          stroke={INK}
          strokeWidth={0.8}
          transform="rotate(25)"
        />
        <ellipse
          rx={5.2}
          ry={3.8}
          fill="#f2c14e"
          stroke={INK}
          strokeWidth={1}
        />
        <rect x={-2.6} y={-3.6} width={1.5} height={7.2} fill={INK} />
        <rect x={0.6} y={-3.6} width={1.5} height={7.2} fill={INK} />
        <circle cx={5} r={1.8} fill={INK} />
      </g>
    </svg>
  );
}
