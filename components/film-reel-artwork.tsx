import { useId } from "react";
import styles from "./film-reel-artwork.module.css";

// Parallel edges along the three frames, then a tight turn into the spool.
const upperEdge = "M8 143 C128 36 248 95 368 145 Q400 159 431 157";
const lowerEdge = "M8 337 C128 230 248 289 368 339 Q421 361 459 279";
const film = upperEdge + " L459 279 Q421 361 368 339 C248 289 128 230 8 337 Z";
const frames = [
  { x: 68, y: 205, slope: -26 },
  { x: 188, y: 184, slope: 6 },
  { x: 308, y: 217, slope: 21 },
];

export function FilmReelArtwork() {
  const id = useId();
  const ref = (name: string) => `url(#${id}-${name})`;

  return (
    <div
      aria-hidden="true"
      className={`${styles.artwork} pointer-events-none relative mx-auto mt-5 w-full max-w-[680px] lg:mt-0`}
    >
      <svg viewBox="0 0 720 398" className="block w-full">
        <defs>
          <clipPath id={`${id}-behind-rim`}>
            <path d="M0 0 H500 C390 65 382 300 500 398 H0 Z" />
          </clipPath>
          <clipPath id={`${id}-film`}>
            <path d={film} />
          </clipPath>
          <clipPath id={`${id}-windows`}>
            <path d="M8 165 C128 58 248 117 368 167 V317 C248 267 128 208 8 315 Z" />
          </clipPath>
          <clipPath id={`${id}-frame`}>
            <rect x="-56" y="-100" width="112" height="200" />
          </clipPath>
          <linearGradient id={`${id}-reflection`}>
            <stop stopColor="#fff" stopOpacity=".26" />
            <stop offset=".12" stopColor="#000" stopOpacity=".04" />
            <stop offset=".37" stopColor="#fff" stopOpacity=".02" />
            <stop offset=".55" stopColor="#fff" stopOpacity=".16" />
            <stop offset=".73" stopColor="#000" stopOpacity=".12" />
            <stop offset=".84" stopColor="#000" stopOpacity=".38" />
            <stop offset=".91" stopColor="#fff" stopOpacity=".3" />
            <stop offset=".96" stopColor="#000" stopOpacity=".68" />
          </linearGradient>
          <radialGradient id={`${id}-ground`}>
            <stop stopOpacity=".95" />
            <stop offset="1" stopOpacity="0" />
          </radialGradient>
        </defs>

        <ellipse cx="521" cy="365" rx="195" ry="32" fill={ref("ground")} />
        <image href="/film-reel.webp" x="353" y="12" width="356" height="356" />

        <g clipPath={ref("behind-rim")}>
          <g className={styles.strip}>
            <ellipse cx="232" cy="353" rx="230" ry="31" fill={ref("ground")} opacity=".65" />
            <path d={film} fill="#0a0908" stroke="#999" strokeWidth="1.6" />
            <g clipPath={ref("film")}>
              {/* Dash lengths follow the actual arc length on each edge. */}
              <g className={styles.perforations} fill="none" stroke="#bbb" strokeWidth="8" strokeDasharray="10 9">
                <path d={upperEdge} transform="translate(0 11)" />
                <path d={lowerEdge} transform="translate(0 -11)" />
              </g>
              <g clipPath={ref("windows")}>
                {frames.map(({ x, y, slope }, index) => (
                  <g
                    key={x}
                    transform={`translate(${x} ${y}) skewY(${slope})`}
                    clipPath={ref("frame")}
                  >
                    <rect x="-56" y="-100" width="112" height="200" fill="#272727" />
                    <image
                      className={styles.poster}
                      href="/fixtures/film-frames.webp"
                      x={-64 - index * 128}
                      y="-85"
                      width="384"
                      height="170"
                      style={{ animationDelay: `${2.1 - index * 0.15}s` }}
                    />
                  </g>
                ))}
              </g>
              <path d={film} fill={ref("reflection")} />
            </g>
          </g>
        </g>
      </svg>
      <div className={styles.face}>
        <div className={styles.turn} />
      </div>
    </div>
  );
}
