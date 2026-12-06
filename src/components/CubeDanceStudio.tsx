import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  RotateCcw,
  Play,
  Square,
  Sparkles,
  Volume2,
  Compass,
  Orbit,
} from 'lucide-react';
import { cubeDanceAudio, type CubeTimbre } from '../audio/cubeDanceAudio';
import {
  CUBE_DANCE_ADJACENCY,
  CUBE_DANCE_EDGES,
  CUBE_DANCE_NODE_MAP,
  CUBE_DANCE_NODES,
  CUBE_DANCE_SUM_LABELS,
  CUBE_DANCE_TOURS,
  computeCubeTransition,
  type CubeTransitionResult,
  type Vec3,
} from '../engine/cubeDance';
import { PitchClassClock } from './PitchClassClock';

interface ProjectedPoint {
  sx: number;
  sy: number;
  z: number;
  scale: number;
}

const CLASSIC_YAW = 0;
const CLASSIC_PITCH = 0;
const TILT_3D_YAW = 0.35;
const TILT_3D_PITCH = 0;

/** Rotate a 3D world point by yaw (Y-axis) and pitch (X-axis), then project with perspective */
function project3D(
  p: Vec3,
  yaw: number,
  pitch: number,
  zoom: number
): ProjectedPoint {
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);

  // Rotate around Y (yaw)
  const x1 = p.x * cosY + p.z * sinY;
  const z1 = -p.x * sinY + p.z * cosY;

  // Rotate around X (pitch)
  const y2 = p.y * cosP - z1 * sinP;
  const z2 = p.y * sinP + z1 * cosP;

  // Perspective camera at z = +5.2 (gives rich 3D depth & zero node overlap across all 4 cubes)
  const camDist = 5.2;
  const fov = 470 * zoom;
  const scale = fov / Math.max(1.5, camDist - z2);

  return {
    sx: 300 + x1 * scale,
    sy: 270 + y2 * scale,
    z: z2,
    scale,
  };
}

export const CubeDanceStudio: React.FC = () => {
  // Audio timbre ('epiano' | 'strings')
  const [timbre, setTimbre] = useState<CubeTimbre>('epiano');

  // 3D Camera state (orbit yaw, pitch, zoom, smooth auto-orbit)
  const [yaw, setYaw] = useState(CLASSIC_YAW);
  const [pitch, setPitch] = useState(CLASSIC_PITCH);
  const [zoom, setZoom] = useState(1.0);
  const [autoOrbit, setAutoOrbit] = useState(false);

  // Dragging refs
  const draggingRef = useRef(false);
  const dragMovedRef = useRef(false);
  const lastPointerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  // Active chord state + parsimonious voice-leading history
  const [transition, setTransition] = useState<CubeTransitionResult>(() =>
    computeCubeTransition(null, null, CUBE_DANCE_NODE_MAP['C'])
  );
  const [prevNodeId, setPrevNodeId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [recentTrail, setRecentTrail] = useState<string[]>(['C']);

  // Guided tour playback
  const [activeTourId, setActiveTourId] = useState<string | null>(null);
  const tourTimerRef = useRef<number | null>(null);
  const transitionRef = useRef(transition);
  transitionRef.current = transition;
  const timbreRef = useRef(timbre);
  timbreRef.current = timbre;

  // Cleanup audio & timers on unmount
  useEffect(() => {
    return () => {
      if (tourTimerRef.current !== null) {
        window.clearTimeout(tourTimerRef.current);
      }
      cubeDanceAudio.stopAll(0.08);
    };
  }, []);

  // Gentle 3D auto-orbit animation loop
  useEffect(() => {
    if (!autoOrbit) return;
    let raf = 0;
    let lastTime = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      setYaw((prev) => prev + dt * 0.28);
      raf = window.requestAnimationFrame(step);
    };
    raf = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(raf);
  }, [autoOrbit]);

  const stopTour = useCallback(() => {
    setActiveTourId(null);
    if (tourTimerRef.current !== null) {
      window.clearTimeout(tourTimerRef.current);
      tourTimerRef.current = null;
    }
  }, []);

  // Select / click any node on Cube Dance with smart parsimonious voice leading
  const selectNode = useCallback(
    (nodeId: string, fromTour = false) => {
      if (!fromTour) stopTour();
      const target = CUBE_DANCE_NODE_MAP[nodeId];
      if (!target) return;

      const prev = transitionRef.current;
      const nextTrans = computeCubeTransition(prev.midi, prev.node, target);
      setPrevNodeId(prev.node.id);
      setTransition(nextTrans);
      setRecentTrail((trail) => [...trail.slice(-7), nodeId]);

      cubeDanceAudio.playTriad(
        nextTrans.midi,
        timbreRef.current,
        timbreRef.current === 'strings' ? 3.8 : 2.6
      );
    },
    [stopTour]
  );

  // Start a curated musical tour along Cube Dance edges
  const startTour = useCallback(
    (tourId: string) => {
      if (activeTourId === tourId) {
        stopTour();
        cubeDanceAudio.stopAll(0.15);
        return;
      }
      stopTour();
      const tour = CUBE_DANCE_TOURS.find((t) => t.id === tourId);
      if (!tour) return;

      setActiveTourId(tourId);
      let idx = 0;

      const runStep = () => {
        const nid = tour.nodeIds[idx];
        selectNode(nid, true);
        idx += 1;
        if (idx < tour.nodeIds.length) {
          const stepDelayMs = timbreRef.current === 'strings' ? 1450 : 1050;
          tourTimerRef.current = window.setTimeout(runStep, stepDelayMs);
        } else {
          tourTimerRef.current = window.setTimeout(() => {
            setActiveTourId(null);
          }, 1200);
        }
      };

      runStep();
    },
    [activeTourId, stopTour, selectNode]
  );

  // Pointer orbit handlers on the 3D SVG stage
  const handleStagePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if ((e.target as HTMLElement).closest('[data-cube-node]')) return;
    draggingRef.current = true;
    dragMovedRef.current = false;
    lastPointerRef.current = { x: e.clientX, y: e.clientY };
    setAutoOrbit(false);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic event errors
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingRef.current) return;
    const dx = e.clientX - lastPointerRef.current.x;
    const dy = e.clientY - lastPointerRef.current.y;
    if (Math.abs(dx) + Math.abs(dy) > 2) dragMovedRef.current = true;
    lastPointerRef.current = { x: e.clientX, y: e.clientY };

    setYaw((prev) => prev + dx * 0.008);
    setPitch((prev) => Math.max(-1.15, Math.min(1.15, prev - dy * 0.008)));
  };

  const handleStagePointerUp = () => {
    draggingRef.current = false;
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    setZoom((z) => Math.max(0.72, Math.min(1.45, z - e.deltaY * 0.0008)));
  };

  // Focus node for neighbor highlighting (hover takes immediate visual precedence over active)
  const focusId = hoveredId ?? transition.node.id;
  const focusNeighbors = useMemo(() => {
    const list = CUBE_DANCE_ADJACENCY[focusId] ?? [];
    const map = new Map<string, 'ccw' | 'cw'>();
    for (const item of list) {
      map.set(item.id, item.direction);
    }
    return map;
  }, [focusId]);

  // Project all 28 nodes and 8 sum labels into 2D screen coords with depth
  const projectedNodes = useMemo(() => {
    const map: Record<string, ProjectedPoint> = {};
    for (const node of CUBE_DANCE_NODES) {
      map[node.id] = project3D(node.pos, yaw, pitch, zoom);
    }
    return map;
  }, [yaw, pitch, zoom]);

  const projectedSumLabels = useMemo(
    () =>
      CUBE_DANCE_SUM_LABELS.map((item) => ({
        ...item,
        proj: project3D(item.pos, yaw, pitch, zoom),
      })),
    [yaw, pitch, zoom]
  );

  // Depth-sorted edges (painter's algorithm: back to front)
  const sortedEdges = useMemo(() => {
    return [...CUBE_DANCE_EDGES]
      .map((edge) => {
        const pA = projectedNodes[edge.from];
        const pB = projectedNodes[edge.to];
        return {
          edge,
          pA,
          pB,
          avgZ: (pA.z + pB.z) / 2,
        };
      })
      .sort((a, b) => a.avgZ - b.avgZ);
  }, [projectedNodes]);

  // Depth-sorted nodes (back to front)
  const sortedNodes = useMemo(() => {
    return [...CUBE_DANCE_NODES]
      .map((node) => ({
        node,
        proj: projectedNodes[node.id],
      }))
      .sort((a, b) => a.proj.z - b.proj.z);
  }, [projectedNodes]);

  const activeNode = transition.node;
  const activeNeighborsList = CUBE_DANCE_ADJACENCY[activeNode.id] ?? [];

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-slate-950">
      {/* Compact Top Control Strip */}
      <div className="compact-bar shrink-0 flex items-center justify-between gap-2 px-3 sm:px-5 py-1.5 border-b border-slate-900 bg-slate-950/90 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-500/15 border border-indigo-400/40 text-xs font-semibold text-indigo-200">
            <Box className="w-3.5 h-3.5 text-indigo-400" />
            <span>Cube Dance 立方體之舞</span>
          </span>

          {/* Timbre Switcher: Electric Piano vs String Pad */}
          <div className="flex items-center bg-slate-900 p-0.5 rounded-lg border border-slate-800 text-xs">
            <button
              type="button"
              onClick={() => {
                setTimbre('epiano');
                cubeDanceAudio.playTriad(transition.midi, 'epiano', 2.4);
              }}
              className={`px-2.5 py-1 rounded-md font-medium transition cursor-pointer ${
                timbre === 'epiano'
                  ? 'bg-sky-500 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              電鋼琴
            </button>
            <button
              type="button"
              onClick={() => {
                setTimbre('strings');
                cubeDanceAudio.playTriad(transition.midi, 'strings', 3.4);
              }}
              className={`px-2.5 py-1 rounded-md font-medium transition cursor-pointer ${
                timbre === 'strings'
                  ? 'bg-violet-400 text-slate-950 font-semibold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              弦樂 Pad
            </button>
          </div>
        </div>

        {/* Camera & Auto-Tour Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setAutoOrbit(false);
              setYaw(CLASSIC_YAW);
              setPitch(CLASSIC_PITCH);
              setZoom(1.0);
            }}
            className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[11px] text-slate-300 transition cursor-pointer"
            title="對齊 Douthett & Steinbach 經典立體對稱構圖"
          >
            <Compass className="w-3 h-3" />
            <span>經典視角</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setAutoOrbit(false);
              setYaw(TILT_3D_YAW);
              setPitch(TILT_3D_PITCH);
              setZoom(1.0);
            }}
            className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[11px] text-slate-300 transition cursor-pointer"
            title="切換側旋立體 3D 透視視角"
          >
            <RotateCcw className="w-3 h-3" />
            <span className="hidden sm:inline">3D 側視</span>
          </button>

          <button
            type="button"
            onClick={() => setAutoOrbit((v) => !v)}
            className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-medium transition cursor-pointer ${
              autoOrbit
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
            title="開啟或暫停 3D 自動旋轉"
          >
            <Orbit className="w-3 h-3" />
            <span>{autoOrbit ? '旋轉中' : '自動旋轉'}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              cubeDanceAudio.playTriad(
                transition.midi,
                timbre,
                timbre === 'strings' ? 3.6 : 2.5
              )
            }
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-semibold transition cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>重聽</span>
          </button>
        </div>
      </div>

      {/* Main Split Workspace: Interactive 3D Cube Dance Stage + Pitch-Class & Voice-Leading Inspector */}
      <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
        {/* LEFT / MAIN: Rotatable 3D Cube Dance Canvas */}
        <div className="relative flex-1 min-h-0 flex items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_center,rgba(30,41,59,0.45)_0%,rgba(2,6,23,1)_72%)]">
          {/* Legend Overlay (Top-Left, hidden on ultra-short mobile landscape so top sum boxes stay clear) */}
          <div className="compact-hide-short absolute top-2.5 left-3 z-10 pointer-events-none flex flex-wrap items-center gap-2 text-[10px] sm:text-[11px] bg-slate-950/75 backdrop-blur px-2.5 py-1.5 rounded-xl border border-slate-800/90">
            <span className="flex items-center gap-1 text-emerald-300 font-medium">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
              當前和弦
            </span>
            <span className="flex items-center gap-1 text-sky-300 font-medium">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-400" />
              升半音 +1 (逆時針)
            </span>
            <span className="flex items-center gap-1 text-amber-300 font-medium">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
              降半音 -1 (順時針)
            </span>
          </div>

          {/* Drag Hint (Bottom-Left) */}
          <div className="compact-hide-short absolute bottom-2.5 left-3 z-10 pointer-events-none text-[10px] text-slate-500 bg-slate-950/70 px-2.5 py-1 rounded-lg border border-slate-800/80">
            拖曳空白處可 360° 旋轉 3D 立方體 · 滾輪縮放 · 點擊任一節點聆聽半音聲部導進
          </div>

          {/* Interactive 3D Projected SVG */}
          <svg
            viewBox="0 -18 600 576"
            onPointerDown={handleStagePointerDown}
            onPointerMove={handleStagePointerMove}
            onPointerUp={handleStagePointerUp}
            onPointerCancel={handleStagePointerUp}
            onWheel={handleWheel}
            className="w-full h-full max-w-[780px] max-h-full touch-none select-none cursor-grab active:cursor-grabbing"
            aria-label="Cube Dance 3D 互動和聲拓撲圖"
          >
            <defs>
              <filter id="cube-glow" x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="4" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Outer Boxed Pitch-Class Sum Labels (1, 2, 4, 5, 7, 8, 10, 11) */}
            {projectedSumLabels.map((item) => {
              const isCurrentLayer = activeNode.pcSum === item.value;
              const size = Math.max(20, 26 * (item.proj.scale / 88));
              return (
                <g
                  key={`sum-${item.value}`}
                  transform={`translate(${item.proj.sx.toFixed(1)}, ${item.proj.sy.toFixed(1)})`}
                  opacity={Math.max(0.45, Math.min(1, 0.72 + item.proj.z * 0.15))}
                >
                  <rect
                    x={-size / 2}
                    y={-size / 2}
                    width={size}
                    height={size}
                    rx={4}
                    fill={
                      isCurrentLayer
                        ? 'rgba(99, 102, 241, 0.25)'
                        : 'rgba(15, 23, 42, 0.8)'
                    }
                    stroke={isCurrentLayer ? '#818cf8' : '#334155'}
                    strokeWidth={isCurrentLayer ? 1.8 : 1.1}
                  />
                  <text
                    textAnchor="middle"
                    dominantBaseline="central"
                    className={`font-mono font-bold text-[11px] ${
                      isCurrentLayer ? 'fill-indigo-200' : 'fill-slate-400'
                    }`}
                  >
                    {item.value}
                  </text>
                </g>
              );
            })}

            {/* Depth-Sorted 3D Edges (with dark crossing halo for crisp 3D depth separation!) */}
            {sortedEdges.map(({ edge, pA, pB, avgZ }) => {
              const touchesFocus =
                edge.from === focusId || edge.to === focusId;
              const isLastStep =
                prevNodeId !== null &&
                ((edge.from === prevNodeId && edge.to === activeNode.id) ||
                  (edge.to === prevNodeId && edge.from === activeNode.id));

              let dirFromFocus: 'ccw' | 'cw' | null = null;
              if (edge.from === focusId) dirFromFocus = edge.directionFromTo;
              else if (edge.to === focusId)
                dirFromFocus = edge.directionFromTo === 'ccw' ? 'cw' : 'ccw';

              const depthOpacity = Math.max(
                0.28,
                Math.min(1, 0.65 + avgZ * 0.28)
              );

              let stroke = edge.isCubeEdge ? '#64748b' : '#334155';
              let strokeWidth = edge.isCubeEdge ? 2.8 : 1.35;
              let opacity = depthOpacity;

              if (touchesFocus && dirFromFocus) {
                stroke = dirFromFocus === 'ccw' ? '#38bdf8' : '#fbbf24';
                strokeWidth = edge.isCubeEdge ? 3.8 : 2.6;
                opacity = 0.98;
              } else if (isLastStep) {
                stroke = '#34d399';
                strokeWidth = 3.4;
                opacity = 0.95;
              }

              return (
                <g key={edge.id}>
                  {/* Dark depth-crossing gap halo for bold 3D cube edges */}
                  {edge.isCubeEdge && (
                    <line
                      x1={pA.sx}
                      y1={pA.sy}
                      x2={pB.sx}
                      y2={pB.sy}
                      stroke="#020617"
                      strokeWidth={strokeWidth + 4.5}
                      strokeLinecap="round"
                      opacity={0.85}
                    />
                  )}
                  <line
                    x1={pA.sx}
                    y1={pA.sy}
                    x2={pB.sx}
                    y2={pB.sy}
                    stroke={stroke}
                    strokeWidth={strokeWidth}
                    strokeLinecap="round"
                    opacity={opacity}
                    filter={touchesFocus ? 'url(#cube-glow)' : undefined}
                  />
                </g>
              );
            })}

            {/* Depth-Sorted 28 Chord Nodes */}
            {sortedNodes.map(({ node, proj }) => {
              const isActive = node.id === activeNode.id;
              const isHovered = node.id === hoveredId;
              const neighborDir = focusNeighbors.get(node.id);
              const isAug = node.quality === 'augmented';

              const depthScale = Math.max(0.75, Math.min(1.25, proj.scale / 88));
              const baseR = isAug ? 14 : 11.5;
              const r =
                (isActive ? baseR + 3.5 : neighborDir ? baseR + 1.5 : baseR) *
                depthScale;

              let fill = '#0f172a';
              let stroke = isAug ? '#a855f7' : '#64748b';
              let textClass = isAug ? 'fill-purple-200' : 'fill-slate-200';

              if (isActive) {
                fill = '#10b981';
                stroke = '#ecfdf5';
                textClass = 'fill-slate-950 font-extrabold';
              } else if (neighborDir === 'ccw') {
                fill = '#0c4a6e';
                stroke = '#38bdf8';
                textClass = 'fill-sky-100 font-bold';
              } else if (neighborDir === 'cw') {
                fill = '#78350f';
                stroke = '#fbbf24';
                textClass = 'fill-amber-100 font-bold';
              } else if (isHovered) {
                fill = '#1e293b';
                stroke = '#e2e8f0';
              }

              const nodeOpacity =
                isActive || neighborDir || isHovered
                  ? 1
                  : Math.max(0.55, Math.min(1, 0.76 + proj.z * 0.2));

              // Place label cleanly outside augmented poles, inside/next to triad nodes
              const labelInside = !isAug;

              return (
                <g
                  key={node.id}
                  data-cube-node={node.id}
                  transform={`translate(${proj.sx.toFixed(1)}, ${proj.sy.toFixed(1)})`}
                  opacity={nodeOpacity}
                  onMouseEnter={() => setHoveredId(node.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!dragMovedRef.current) selectNode(node.id);
                  }}
                  className="cursor-pointer"
                >
                  {/* Active Pulse Ring */}
                  {isActive && (
                    <circle
                      r={r + 6}
                      fill="none"
                      stroke="#34d399"
                      strokeWidth="2"
                      strokeOpacity="0.65"
                      filter="url(#cube-glow)"
                    />
                  )}

                  {/* Main Interactive Hit Target */}
                  <circle
                    r={r}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={isActive ? 2.5 : neighborDir ? 2 : 1.4}
                    filter={isActive || neighborDir ? 'url(#cube-glow)' : undefined}
                  />

                  {/* Chord Label */}
                  {labelInside ? (
                    <text
                      textAnchor="middle"
                      dominantBaseline="central"
                      style={{ fontSize: `${Math.round(10.5 * depthScale)}px` }}
                      className={`pointer-events-none select-none font-semibold ${textClass}`}
                    >
                      {node.label}
                    </text>
                  ) : (
                    <>
                      <text
                        textAnchor="middle"
                        dominantBaseline="central"
                        style={{ fontSize: `${Math.round(9.5 * depthScale)}px` }}
                        className={`pointer-events-none select-none font-bold ${textClass}`}
                      >
                        {node.label.replace(' aug', '+')}
                      </text>
                      <text
                        y={node.id === 'Abaug' ? -r - 10 : node.id === 'Daug' ? r + 12 : -r - 9}
                        textAnchor="middle"
                        dominantBaseline="central"
                        className="pointer-events-none select-none fill-purple-300 text-[10.5px] font-bold"
                      >
                        {node.label}
                      </text>
                    </>
                  )}

                  {/* Direction micro-pill (+1 / -1) on hovered/focused neighbors */}
                  {neighborDir && !isActive && (
                    <g transform={`translate(${r + 5}, ${-r + 2})`}>
                      <rect
                        x={-9}
                        y={-6}
                        width={18}
                        height={12}
                        rx={6}
                        fill={neighborDir === 'ccw' ? '#0284c7' : '#d97706'}
                      />
                      <text
                        textAnchor="middle"
                        dominantBaseline="central"
                        className="pointer-events-none fill-white text-[8px] font-mono font-bold"
                      >
                        {neighborDir === 'ccw' ? '+1' : '-1'}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        {/* RIGHT INSPECTOR: Pitch-Class Clock, Mini Piano, Voice-Leading Breakdown & Guided Tours */}
        <aside className="shrink-0 w-full md:w-[300px] lg:w-[340px] xl:w-[370px] border-t md:border-t-0 md:border-l border-slate-800/90 bg-slate-950/95 overflow-y-auto px-3.5 py-3 space-y-3 max-h-[42dvh] md:max-h-none">
          {/* Active Chord & Voice-Leading Breakdown */}
          <div className="rounded-xl bg-slate-900/85 border border-slate-800 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-extrabold text-slate-50">
                  {activeNode.label}
                </span>
                <span className="text-xs text-slate-400">
                  {activeNode.quality === 'augmented'
                    ? '增三和弦（極點）'
                    : activeNode.quality === 'major'
                      ? '大三和弦'
                      : '小三和弦'}
                </span>
              </div>
              <span className="px-2 py-0.5 rounded-md bg-indigo-500/15 border border-indigo-400/35 text-[11px] font-mono text-indigo-300">
                和 = {activeNode.pcSum === 0 ? '0 (12)' : activeNode.pcSum}
              </span>
            </div>

            {/* 3-Voice Movement Breakdown */}
            <div className="grid grid-cols-3 gap-1.5">
              {transition.allVoices.map((v, i) => {
                const stayed = v.delta === 0;
                const sign = v.delta > 0 ? `+${v.delta}` : `${v.delta}`;
                return (
                  <div
                    key={`${v.toMidi}-${i}`}
                    className={`px-2 py-1.5 rounded-lg border text-center font-mono ${
                      stayed
                        ? 'bg-amber-500/10 border-amber-400/30 text-amber-200'
                        : v.delta > 0
                          ? 'bg-sky-500/15 border-sky-400/45 text-sky-200'
                          : 'bg-amber-500/20 border-amber-400/50 text-amber-100'
                    }`}
                  >
                    <div className="text-xs font-bold">
                      {stayed ? v.toName : `${v.fromName}→${v.toName}`}
                    </div>
                    <div className="text-[10px] opacity-75">
                      {stayed ? '共同音不動' : `${sign} 半音`}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 1-Click Direct Adjacent Neighbors */}
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-500 mb-1">
                一步半音可達鄰居（點擊平滑過渡）
              </div>
              <div className="flex flex-wrap gap-1.5">
                {activeNeighborsList.map((nb) => {
                  const target = CUBE_DANCE_NODE_MAP[nb.id];
                  const isUp = nb.direction === 'ccw';
                  return (
                    <button
                      key={nb.id}
                      type="button"
                      onClick={() => selectNode(nb.id)}
                      onMouseEnter={() => setHoveredId(nb.id)}
                      onMouseLeave={() => setHoveredId(null)}
                      className={`px-2 py-1 rounded-lg border text-xs font-semibold transition cursor-pointer flex items-center gap-1 ${
                        isUp
                          ? 'bg-sky-500/15 hover:bg-sky-500/25 border-sky-400/45 text-sky-200'
                          : 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-400/45 text-amber-200'
                      }`}
                    >
                      <span>{target.label}</span>
                      <span className="text-[10px] font-mono opacity-80">
                        {isUp ? '+1↑' : '-1↓'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Synchronized Pitch-Class Clock + Mini Piano */}
          <PitchClassClock transition={transition} />

          {/* Guided Auto-Tours */}
          <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-2.5 space-y-2">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-300">
              <Sparkles className="w-3.5 h-3.5 text-sky-400" />
              <span>幾何聲部導進自動示範</span>
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {CUBE_DANCE_TOURS.map((tour) => {
                const running = activeTourId === tour.id;
                return (
                  <button
                    key={tour.id}
                    type="button"
                    onClick={() => startTour(tour.id)}
                    className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg border text-xs font-medium transition cursor-pointer ${
                      running
                        ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                        : 'bg-slate-950/70 hover:bg-slate-800/80 border-slate-800 text-slate-300'
                    }`}
                  >
                    <span className="truncate">{tour.name}</span>
                    {running ? (
                      <Square className="w-3 h-3 fill-current shrink-0 text-emerald-400" />
                    ) : (
                      <Play className="w-3 h-3 fill-current shrink-0 text-sky-400" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Recent Chord Path */}
          {recentTrail.length > 1 && (
            <div className="text-[10px] text-slate-500 flex items-center gap-1 flex-wrap">
              <span>路徑：</span>
              {recentTrail.map((id, i) => (
                <React.Fragment key={`${id}-${i}`}>
                  {i > 0 && <span>→</span>}
                  <button
                    type="button"
                    onClick={() => selectNode(id)}
                    className="px-1.5 py-0.5 rounded bg-slate-900 hover:bg-slate-800 text-slate-300 font-medium cursor-pointer"
                  >
                    {CUBE_DANCE_NODE_MAP[id]?.label ?? id}
                  </button>
                </React.Fragment>
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
