import React, { useEffect, useRef } from 'react';

const GLOBE_CX = 360;
const GLOBE_CY = 360;
const GLOBE_RADIUS = 250;

/**
 * Deterministic 3D-projected hexagonal globe tiles so the hemisphere reads
 * with realistic curvature, depth shading, and glowing PulseCRM clusters.
 */
function buildHexGlobeTiles() {
  const tiles = [];
  const hexRadius = 18;
  const dx = hexRadius * 1.78;
  const dy = hexRadius * 1.54;

  // Pseudo-random deterministic noise in [0, 1) from grid indices
  const hash = (r, c) => {
    const n = Math.sin(r * 127.1 + c * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  };

  let idx = 0;
  for (let row = -10; row <= 10; row += 1) {
    for (let col = -10; col <= 10; col += 1) {
      const xOffset = (row % 2 !== 0 ? dx * 0.5 : 0);
      const rawX = col * dx + xOffset;
      const rawY = row * dy;
      const distSq = rawX * rawX + rawY * rawY;
      const maxR = GLOBE_RADIUS * 0.96;

      if (distSq > maxR * maxR) continue;

      const dist = Math.sqrt(distSq);
      const normDist = dist / GLOBE_RADIUS;
      const nz = Math.sqrt(Math.max(0, 1 - normDist * normDist));
      const nx = rawX / GLOBE_RADIUS;
      const ny = rawY / GLOBE_RADIUS;

      // Subtle spherical warp outward near the rim
      const warp = 1 + (1 - nz) * 0.08;
      const cx = GLOBE_CX + rawX * warp;
      const cy = GLOBE_CY + rawY * warp;

      // Directional lighting from upper-left / front-right accent
      const light = Math.max(0, nx * -0.25 + ny * 0.45 + nz * 0.82);
      const n = hash(row, col);

      // Cluster pattern resembling the glowing ocean/tech clusters in the reference
      const wave =
        Math.sin(row * 0.65 + col * 0.35) +
        Math.cos(col * 0.55 - row * 0.4);
      const isGlowing = wave > 0.45 && nz > 0.32;
      const isTeal = isGlowing && (wave > 1.05 || n > 0.62);
      const isBrightCore = isGlowing && wave > 1.25 && nz > 0.55;

      // Shrink & compress hexagons slightly near the sphere horizon
      const scaleX = 0.62 + nz * 0.42;
      const scaleY = 0.58 + nz * 0.46;
      const points = [];
      for (let i = 0; i < 6; i += 1) {
        const angle = (Math.PI / 3) * i - Math.PI / 6;
        const px = cx + Math.cos(angle) * (hexRadius * 0.88) * scaleX;
        const py = cy + Math.sin(angle) * (hexRadius * 0.88) * scaleY;
        points.push(`${px.toFixed(1)},${py.toFixed(1)}`);
      }

      // Extruded prism depth shadow offset away from center
      const extrudeX = nx * 9 * (1 - nz * 0.45);
      const extrudeY = ny * 9 * (1 - nz * 0.45) + 4;
      const basePoints = [];
      for (let i = 0; i < 6; i += 1) {
        const angle = (Math.PI / 3) * i - Math.PI / 6;
        const px = cx + extrudeX + Math.cos(angle) * (hexRadius * 0.88) * scaleX;
        const py = cy + extrudeY + Math.sin(angle) * (hexRadius * 0.88) * scaleY;
        basePoints.push(`${px.toFixed(1)},${py.toFixed(1)}`);
      }

      let fill = '#1E2D40';
      let stroke = 'rgba(79, 131, 204, 0.22)';
      if (isBrightCore) {
        fill = '#D7EEFC';
        stroke = '#EAF3FC';
      } else if (isTeal) {
        fill = '#48B8A5';
        stroke = '#7DD8C8';
      } else if (isGlowing) {
        fill = '#4F83CC';
        stroke = '#8BB5EC';
      } else if (light > 0.62) {
        fill = '#2B3F59';
        stroke = 'rgba(79, 131, 204, 0.34)';
      }

      tiles.push({
        id: `hex-${idx}`,
        points: points.join(' '),
        basePoints: basePoints.join(' '),
        fill,
        stroke,
        nz,
        isGlowing,
        isTeal,
        isBrightCore,
        delay: `${((idx % 11) * 0.38).toFixed(2)}s`,
        duration: `${(3.8 + (idx % 5) * 0.55).toFixed(2)}s`,
      });
      idx += 1;
    }
  }

  // Paint back-to-front so foreground hexes overlap cleanly
  return tiles.sort((a, b) => a.nz - b.nz);
}

const GLOBE_TILES = buildHexGlobeTiles();

const FLOATING_HEXES = [
  { id: 'fh-1', x: '52%', y: '16%', size: 54, delay: '0s', variant: 'primary' },
  { id: 'fh-2', x: '68%', y: '25%', size: 38, delay: '1.4s', variant: 'accent' },
  { id: 'fh-3', x: '45%', y: '72%', size: 46, delay: '0.8s', variant: 'primary' },
  { id: 'fh-4', x: '84%', y: '44%', size: 34, delay: '2.1s', variant: 'accent' },
];

export default function LoginBackdrop() {
  const containerRef = useRef(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof window === 'undefined') return undefined;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    if (reducedMotion || !finePointer) return undefined;

    let frameId = null;
    let targetX = 0;
    let targetY = 0;

    const commit = () => {
      frameId = null;
      el.style.setProperty('--login-px', `${targetX.toFixed(2)}px`);
      el.style.setProperty('--login-py', `${targetY.toFixed(2)}px`);
    };

    const handlePointerMove = (e) => {
      const nx = e.clientX / window.innerWidth - 0.5;
      const ny = e.clientY / window.innerHeight - 0.5;
      targetX = nx * 18;
      targetY = ny * 14;
      if (!frameId) {
        frameId = window.requestAnimationFrame(commit);
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      if (frameId) window.cancelAnimationFrame(frameId);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden bg-gradient-to-br from-[#131C2A] via-[#1E2734] to-[#263445] dark:from-[#0E1520] dark:via-[#17202D] dark:to-[#1E2734]"
      style={{ '--login-px': '0px', '--login-py': '0px' }}
    >
      {/* Subtle architectural dot/grid texture */}
      <div
        className="absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'radial-gradient(rgba(79, 131, 204, 0.35) 1px, transparent 1px)',
          backgroundSize: '28px 28px',
        }}
      />

      {/* Atmospheric PulseCRM Blue & Teal Glows */}
      <div
        className="login-glow-breathe absolute -top-32 left-1/4 w-[520px] h-[520px] rounded-full bg-[#4F83CC]/22 blur-[120px]"
      />
      <div
        className="login-glow-breathe absolute -bottom-28 right-[8%] w-[560px] h-[560px] rounded-full bg-[#48B8A5]/18 blur-[130px]"
        style={{ animationDelay: '2.4s' }}
      />
      <div
        className="absolute top-[30%] right-[20%] w-[360px] h-[360px] rounded-full bg-[#3E6FB5]/25 blur-[100px]"
      />

      {/* Animated 3D Hexagonal Tech Globe (Right / Center-Right) */}
      <div
        className="login-globe-enter absolute right-[-140px] sm:right-[-90px] lg:right-[-4%] xl:right-[4%] bottom-[-110px] sm:bottom-[-80px] lg:top-1/2 lg:-translate-y-1/2 w-[540px] h-[540px] sm:w-[660px] sm:h-[660px] lg:w-[740px] lg:h-[740px]"
      >
        <div
          className="w-full h-full transition-transform duration-300 ease-out"
          style={{
            transform:
              'translate3d(calc(var(--login-px) * -0.9), calc(var(--login-py) * -0.9), 0)',
          }}
        >
          <svg
            viewBox="0 0 720 720"
            className="w-full h-full drop-shadow-[0_24px_60px_rgba(15,23,42,0.55)]"
            fill="none"
          >
            <defs>
              <radialGradient id="crmGlobeCore" cx="42%" cy="38%" r="62%">
                <stop offset="0%" stopColor="#3E6FB5" stopOpacity="0.45" />
                <stop offset="55%" stopColor="#1E2B3E" stopOpacity="0.88" />
                <stop offset="100%" stopColor="#121A26" stopOpacity="0.96" />
              </radialGradient>
              <radialGradient id="crmGlobeRim" cx="68%" cy="68%" r="60%">
                <stop offset="0%" stopColor="#48B8A5" stopOpacity="0.32" />
                <stop offset="65%" stopColor="#4F83CC" stopOpacity="0.14" />
                <stop offset="100%" stopColor="#4F83CC" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="crmOrbitStroke" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#4F83CC" stopOpacity="0.55" />
                <stop offset="50%" stopColor="#48B8A5" stopOpacity="0.45" />
                <stop offset="100%" stopColor="#4F83CC" stopOpacity="0.08" />
              </linearGradient>
            </defs>

            {/* Outer Rotating Telemetry Rings */}
            <g className="login-orbit-cw">
              <circle
                cx={GLOBE_CX}
                cy={GLOBE_CY}
                r="316"
                stroke="url(#crmOrbitStroke)"
                strokeWidth="1.25"
                strokeDasharray="8 12"
              />
              <circle cx={GLOBE_CX} cy="44" r="4" fill="#48B8A5" fillOpacity="0.9" />
              <circle cx="676" cy={GLOBE_CY} r="3.5" fill="#4F83CC" fillOpacity="0.9" />
            </g>

            <g className="login-orbit-ccw">
              <circle
                cx={GLOBE_CX}
                cy={GLOBE_CY}
                r="286"
                stroke="rgba(79, 131, 204, 0.25)"
                strokeWidth="1"
                strokeDasharray="3 9"
              />
              <circle cx="158" cy="158" r="3" fill="#EAF3FC" fillOpacity="0.75" />
              <circle cx="562" cy="562" r="3.5" fill="#48B8A5" fillOpacity="0.85" />
            </g>

            {/* Sphere Base & Rim Glow */}
            <circle cx={GLOBE_CX} cy={GLOBE_CY} r={GLOBE_RADIUS} fill="url(#crmGlobeCore)" />
            <circle cx={GLOBE_CX} cy={GLOBE_CY} r={GLOBE_RADIUS + 6} fill="url(#crmGlobeRim)" />

            {/* Extruded 3D Hexagonal Columns */}
            <g>
              {GLOBE_TILES.map((tile) => (
                <g key={tile.id}>
                  <polygon
                    points={tile.basePoints}
                    fill="#111925"
                    fillOpacity="0.75"
                  />
                  <polygon
                    points={tile.points}
                    fill={tile.fill}
                    stroke={tile.stroke}
                    strokeWidth={tile.isGlowing ? '1.05' : '0.7'}
                    fillOpacity={tile.isGlowing ? 0.92 : 0.78}
                    className={tile.isGlowing ? 'login-hex-pulse' : undefined}
                    style={
                      tile.isGlowing
                        ? {
                            animationDelay: tile.delay,
                            animationDuration: tile.duration,
                          }
                        : undefined
                    }
                  />
                </g>
              ))}
            </g>

            {/* Sphere Specular Highlight Arc */}
            <path
              d="M 165 205 A 240 240 0 0 1 485 150"
              stroke="rgba(234, 243, 252, 0.25)"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </div>
      </div>

      {/* Floating Isometric Hexagonal Prisms */}
      {FLOATING_HEXES.map((hex) => (
        <div
          key={hex.id}
          className="hidden md:block absolute login-float-drift"
          style={{
            left: hex.x,
            top: hex.y,
            animationDelay: hex.delay,
          }}
        >
          <div
            className="transition-transform duration-300 ease-out"
            style={{
              transform:
                'translate3d(calc(var(--login-px) * 0.5), calc(var(--login-py) * 0.5), 0)',
            }}
          >
            <svg
              width={hex.size}
              height={hex.size}
              viewBox="0 0 60 60"
              fill="none"
              className="opacity-70"
            >
              <polygon
                points="30,4 53,17 53,43 30,56 7,43 7,17"
                fill={
                  hex.variant === 'accent'
                    ? 'rgba(72, 184, 165, 0.14)'
                    : 'rgba(79, 131, 204, 0.16)'
                }
                stroke={
                  hex.variant === 'accent'
                    ? 'rgba(72, 184, 165, 0.45)'
                    : 'rgba(79, 131, 204, 0.45)'
                }
                strokeWidth="1.5"
              />
              <polygon
                points="30,14 44,22 44,38 30,46 16,38 16,22"
                fill={
                  hex.variant === 'accent'
                    ? 'rgba(72, 184, 165, 0.22)'
                    : 'rgba(79, 131, 204, 0.24)'
                }
              />
            </svg>
          </div>
        </div>
      ))}

      {/* Bottom-Right Glassmorphic Hexagonal Brand Emblem (matching reference corner) */}
      <div className="hidden lg:flex absolute bottom-9 right-10 xl:right-14 items-center justify-center login-float-slow">
        <div
          className="relative w-32 h-32 xl:w-36 xl:h-36 flex items-center justify-center transition-transform duration-300 ease-out"
          style={{
            transform:
              'translate3d(calc(var(--login-px) * 0.75), calc(var(--login-py) * 0.75), 0)',
          }}
        >
          {/* Soft orbiting halo ring */}
          <svg
            viewBox="0 0 160 160"
            className="absolute inset-0 w-full h-full login-orbit-cw"
            fill="none"
          >
            <circle
              cx="80"
              cy="80"
              r="72"
              stroke="rgba(72, 184, 165, 0.35)"
              strokeWidth="1.2"
              strokeDasharray="6 10"
            />
          </svg>

          {/* Frosted Hexagon Badge */}
          <svg
            viewBox="0 0 140 140"
            className="w-28 h-28 xl:w-32 xl:h-32 drop-shadow-[0_18px_36px_rgba(15,23,42,0.55)]"
            fill="none"
          >
            <defs>
              <linearGradient id="crmHexBadge" x1="10%" y1="0%" x2="90%" y2="100%">
                <stop offset="0%" stopColor="#4F83CC" stopOpacity="0.45" />
                <stop offset="55%" stopColor="#263445" stopOpacity="0.92" />
                <stop offset="100%" stopColor="#48B8A5" stopOpacity="0.38" />
              </linearGradient>
            </defs>
            <path
              d="M70 8 L124 39 L124 101 L70 132 L16 101 L16 39 Z"
              fill="url(#crmHexBadge)"
              stroke="rgba(234, 243, 252, 0.32)"
              strokeWidth="1.8"
            />
            {/* Stacked Isometric Layers Mark */}
            <path
              d="M70 42 L98 56 L70 70 L42 56 Z"
              fill="#FFFFFF"
              fillOpacity="0.96"
            />
            <path
              d="M44 68 L70 81 L96 68 L101 73 L70 89 L39 73 Z"
              fill="#EAF3FC"
              fillOpacity="0.88"
            />
            <path
              d="M44 82 L70 95 L96 82 L101 87 L70 103 L39 87 Z"
              fill="#48B8A5"
              fillOpacity="0.95"
            />
          </svg>
        </div>
      </div>
    </div>
  );
}
