'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Pin } from 'lucide-react';
import type { AnnotationPoint, AnnotationShape, AnnotationTool, ReviewComment } from '@/lib/types';

export type InteractionMode = 'pin' | AnnotationTool;

interface AnnotationOverlayProps {
  mode: InteractionMode;
  color: string;
  strokeWidth?: number;
  visibleComments: ReviewComment[];
  timelineNumbers?: Record<string, number>;
  activeCommentId: string | null;
  draftPin: AnnotationPoint | null;
  draftShapes: AnnotationShape[];
  onSetDraftPin: (pt: AnnotationPoint) => void;
  onAddDraftShape: (shape: AnnotationShape) => void;
  onSelectComment: (comment: ReviewComment) => void;
  onInteractionStart?: () => void;
}

function renderSvgShape(shape: AnnotationShape, opacity = 1) {
  const sw = shape.strokeWidth || 5;
  if (shape.tool === 'freehand') {
    if (shape.points.length < 2) return null;
    const d = shape.points
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${(p.x * 1000).toFixed(1)} ${(p.y * 1000).toFixed(1)}`)
      .join(' ');
    return (
      <path
        key={shape.id}
        d={d}
        fill="none"
        stroke={shape.color}
        strokeWidth={sw}
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={opacity}
      />
    );
  }

  if (shape.points.length < 2) return null;
  const [p1, p2] = [shape.points[0], shape.points[shape.points.length - 1]];
  const x1 = p1.x * 1000;
  const y1 = p1.y * 1000;
  const x2 = p2.x * 1000;
  const y2 = p2.y * 1000;

  if (shape.tool === 'rect') {
    const x = Math.min(x1, x2);
    const y = Math.min(y1, y2);
    const w = Math.abs(x2 - x1);
    const h = Math.abs(y2 - y1);
    return (
      <rect
        key={shape.id}
        x={x}
        y={y}
        width={w}
        height={h}
        rx={4}
        fill="none"
        stroke={shape.color}
        strokeWidth={sw}
        opacity={opacity}
      />
    );
  }

  if (shape.tool === 'circle') {
    const cx = (x1 + x2) / 2;
    const cy = (y1 + y2) / 2;
    const rx = Math.abs(x2 - x1) / 2;
    const ry = Math.abs(y2 - y1) / 2;
    return (
      <ellipse
        key={shape.id}
        cx={cx}
        cy={cy}
        rx={rx}
        ry={ry}
        fill="none"
        stroke={shape.color}
        strokeWidth={sw}
        opacity={opacity}
      />
    );
  }

  if (shape.tool === 'arrow') {
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const headLen = Math.max(20, sw * 4.5);
    const hx1 = x2 - headLen * Math.cos(angle - Math.PI / 6);
    const hy1 = y2 - headLen * Math.sin(angle - Math.PI / 6);
    const hx2 = x2 - headLen * Math.cos(angle + Math.PI / 6);
    const hy2 = y2 - headLen * Math.sin(angle + Math.PI / 6);

    return (
      <g key={shape.id} opacity={opacity}>
        <line
          x1={x1}
          y1={y1}
          x2={x2}
          y2={y2}
          stroke={shape.color}
          strokeWidth={sw}
          strokeLinecap="round"
        />
        <polyline
          points={`${hx1.toFixed(1)},${hy1.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)} ${hx2.toFixed(1)},${hy2.toFixed(1)}`}
          fill="none"
          stroke={shape.color}
          strokeWidth={sw}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    );
  }

  return null;
}

function buildPinSnippet(raw: string): string {
  const clean = raw
    .replace(/^\[(Sugerencia|Prioridad alta|Prioridad media|Prioridad baja)\]\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return '';
  if (clean.length <= 105) return clean;

  // Try stopping cleanly at the first sentence/clause boundary (period, semicolon, comma, or dash)
  // provided it gives meaningful context (>= 22 chars) and stays comfortably readable (<= 125 chars).
  const firstBreak = clean.search(/[.;!?](?:\s|$)|,\s/);
  if (firstBreak >= 22 && firstBreak <= 120) {
    const ch = clean[firstBreak];
    const end = ch === ',' ? firstBreak : firstBreak + 1;
    const head = clean.slice(0, end).trim();
    return end < clean.length ? `${head}${ch === ',' ? '…' : ''}` : head;
  }

  // If the first break was very early (< 22 chars, e.g. "Aquí,"), look for a second clause break
  if (firstBreak > 0 && firstBreak < 22) {
    const rest = clean.slice(firstBreak + 1);
    const secondRel = rest.search(/[.;!?](?:\s|$)|,\s/);
    if (secondRel > 0) {
      const secondIdx = firstBreak + 1 + secondRel;
      if (secondIdx >= 24 && secondIdx <= 125) {
        const ch = clean[secondIdx];
        const end = ch === ',' ? secondIdx : secondIdx + 1;
        const head = clean.slice(0, end).trim();
        return end < clean.length ? `${head}${ch === ',' ? '…' : ''}` : head;
      }
    }
  }

  // Fallback: break on clean word boundary around 110 chars
  const slice = clean.slice(0, 112);
  const lastSpace = slice.lastIndexOf(' ');
  return `${(lastSpace > 60 ? slice.slice(0, lastSpace) : slice).trim()}…`;
}

export default function AnnotationOverlay({
  mode,
  color,
  strokeWidth = 5,
  visibleComments,
  timelineNumbers,
  activeCommentId,
  draftPin,
  draftShapes,
  onSetDraftPin,
  onAddDraftShape,
  onSelectComment,
  onInteractionStart,
}: AnnotationOverlayProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [drawingShape, setDrawingShape] = useState<AnnotationShape | null>(null);
  const [vanishingPin, setVanishingPin] = useState<AnnotationPoint | null>(null);
  const prevDraftPinRef = useRef<AnnotationPoint | null>(null);
  const vanishTimerRef = useRef<number | null>(null);

  // Trigger a crisp "pop-out" vanish burst whenever an unsent draftPin is dismissed
  useEffect(() => {
    if (prevDraftPinRef.current && !draftPin) {
      const ghost = prevDraftPinRef.current;
      setVanishingPin(ghost);
      if (vanishTimerRef.current !== null) window.clearTimeout(vanishTimerRef.current);
      vanishTimerRef.current = window.setTimeout(() => {
        setVanishingPin(null);
        vanishTimerRef.current = null;
      }, 260);
    }
    prevDraftPinRef.current = draftPin;
  }, [draftPin]);

  useEffect(() => {
    return () => {
      if (vanishTimerRef.current !== null) window.clearTimeout(vanishTimerRef.current);
    };
  }, []);

  const getRelativePoint = (e: React.PointerEvent): AnnotationPoint => {
    const rect = containerRef.current!.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    return { x, y };
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('[data-pin-badge="true"]')) return;

    onInteractionStart?.();
    const pt = getRelativePoint(e);

    if (mode === 'pin') {
      onSetDraftPin(pt);
      return;
    }

    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    if (!draftPin) {
      onSetDraftPin(pt);
    }
    setDrawingShape({
      id: `shp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      tool: mode,
      color,
      strokeWidth,
      points: [pt, pt],
    });
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!drawingShape) return;
    const pt = getRelativePoint(e);
    setDrawingShape((prev) => {
      if (!prev) return null;
      if (prev.tool === 'freehand') {
        const last = prev.points[prev.points.length - 1];
        const dist = Math.hypot(pt.x - last.x, pt.y - last.y);
        if (dist < 0.004) return prev;
        return { ...prev, points: [...prev.points, pt] };
      }
      return { ...prev, points: [prev.points[0], pt] };
    });
  };

  const handlePointerUp = () => {
    if (!drawingShape) return;
    const p1 = drawingShape.points[0];
    const p2 = drawingShape.points[drawingShape.points.length - 1];
    const moved = Math.hypot(p2.x - p1.x, p2.y - p1.y) > 0.008 || drawingShape.points.length > 3;
    if (moved) {
      onAddDraftShape(drawingShape);
    }
    setDrawingShape(null);
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      className={`absolute inset-0 z-10 select-none cursor-crosshair ${
        mode === 'pin' ? 'touch-manipulation' : 'touch-none'
      }`}
    >
      {/* SVG Layer for vector drawings */}
      <svg
        viewBox="0 0 1000 1000"
        preserveAspectRatio="none"
        className="w-full h-full pointer-events-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]"
      >
        {visibleComments.map((comment) =>
          comment.annotations.map((shape) =>
            renderSvgShape(shape, comment.resolved ? 0.5 : 0.96)
          )
        )}

        {draftShapes.map((shape) => renderSvgShape(shape, 1))}
        {drawingShape && renderSvgShape(drawingShape, 0.95)}
      </svg>

      {/* Existing comment pins: precision anchor beacon + sleek cinema callout tag */}
      {visibleComments.map((comment) => {
        const isActive = comment.id === activeCommentId;
        const isGeneralComment = comment.timestamp_sec == null && comment.page_number == null;
        const displayNum = isGeneralComment
          ? null
          : (timelineNumbers?.[comment.id] ?? comment.pin_number);
        const snippet = buildPinSnippet(comment.body);
        const showFullCard = isActive || visibleComments.length === 1;

        const badgeCls = isGeneralComment
          ? 'bg-[#252B4F] text-[#FFC557] border border-[#FFC557]/45'
          : isActive
            ? 'bg-[#FFC557] text-[#111428]'
            : comment.resolved
              ? 'bg-emerald-500 text-[#071610]'
              : 'bg-[#FF6F57] text-white';

        const cardBorderCls = isGeneralComment
          ? 'border-[#FFC557]/55 shadow-[0_14px_36px_rgba(0,0,0,0.88)]'
          : isActive
            ? 'border-[#FFC557]/75 shadow-[0_14px_36px_rgba(0,0,0,0.88)]'
            : comment.resolved
              ? 'border-emerald-400/45 shadow-[0_10px_28px_rgba(0,0,0,0.75)]'
              : 'border-white/25 hover:border-[#FF6F57]/75 shadow-[0_10px_28px_rgba(0,0,0,0.78)]';

        // CASE A: General comment OR timecode comment WITHOUT a spatial (pin_x, pin_y) coordinate on the video
        if (comment.pin_x == null || comment.pin_y == null) {
          if (!showFullCard || !snippet) return null;
          return (
            <div
              key={comment.id}
              data-pin-badge="true"
              className="pointer-events-none absolute inset-x-3 bottom-3 z-30 flex justify-center"
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectComment(comment);
                }}
                className={`animate-mango-popover-up pointer-events-auto inline-flex items-start gap-2.5 rounded-xl border bg-[#0A0D1B]/94 backdrop-blur-md px-3 py-2 text-left transition cursor-pointer max-w-[min(92%,380px)] ${cardBorderCls}`}
              >
                <span
                  className={`shrink-0 flex items-center justify-center w-6.5 h-6.5 rounded-md text-xs font-extrabold shadow-sm ${badgeCls}`}
                >
                  {isGeneralComment ? <Pin className="w-3.5 h-3.5" /> : (displayNum ?? '•')}
                </span>
                <span className="flex flex-col min-w-0">
                  {isGeneralComment && (
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#FFC557] mb-0.5 leading-none">
                      Comentario general
                    </span>
                  )}
                  <span className="text-xs sm:text-[13px] font-medium leading-[1.35] text-zinc-50 line-clamp-3 break-words">
                    {snippet}
                  </span>
                </span>
              </button>
            </div>
          );
        }

        // CASE B: Spatial pinned comment WITH exact (pin_x, pin_y) on the frame
        const unfoldLeft = comment.pin_x > 0.52;
        const alignVerticalClass =
          comment.pin_y > 0.8
            ? 'bottom-0 translate-y-1'
            : comment.pin_y < 0.16
              ? 'top-0 -translate-y-1'
              : 'top-1/2 -translate-y-1/2';

        const beaconRingCls = isActive
          ? 'border-[#FFC557] bg-[#FFC557]/25 shadow-[0_0_0_3px_rgba(0,0,0,0.65),0_0_18px_rgba(255,197,87,0.85)]'
          : comment.resolved
            ? 'border-emerald-400 bg-emerald-400/25 shadow-[0_0_0_3px_rgba(0,0,0,0.6)]'
            : 'border-[#FF6F57] bg-[#FF6F57]/25 shadow-[0_0_0_3px_rgba(0,0,0,0.65),0_0_14px_rgba(255,111,87,0.75)]';

        const beaconCoreCls = isActive
          ? 'bg-[#FFC557]'
          : comment.resolved
            ? 'bg-emerald-400'
            : 'bg-[#FF6F57]';

        return (
          <div
            key={comment.id}
            data-pin-badge="true"
            style={{
              left: `${comment.pin_x * 100}%`,
              top: `${comment.pin_y * 100}%`,
            }}
            className={`group/pin absolute -translate-x-1/2 -translate-y-1/2 ${
              isActive ? 'z-30' : 'z-20 hover:z-30'
            }`}
          >
            {/* High-Contrast Cinema Target Pin (clearly visible on both bright and dark footage!) */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectComment(comment);
              }}
              title={`#${displayNum ?? ''} ${comment.author_name}: ${snippet}`}
              className={`relative flex items-center justify-center transition cursor-pointer ${
                showFullCard
                  ? `w-7 h-7 sm:w-8 sm:h-8 rounded-full border-[2.5px] ${beaconRingCls} hover:scale-110`
                  : `w-8 h-8 rounded-lg border-2 border-white text-xs font-extrabold shadow-xl hover:scale-110 ${badgeCls}`
              }`}
            >
              {showFullCard ? (
                <>
                  <span
                    className={`pointer-events-none absolute inset-0 rounded-full animate-ping opacity-35 ${beaconCoreCls}`}
                  />
                  <span className="relative w-3 h-3 rounded-full bg-white ring-2 ring-[#0B0E1D]" />
                </>
              ) : (
                <span>{displayNum ?? '•'}</span>
              )}
            </button>

            {/* Sleek Cinema Callout Card (integrated square number + full first sentence/clause) */}
            {snippet ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectComment(comment);
                }}
                className={`absolute ${alignVerticalClass} ${
                  unfoldLeft
                    ? 'right-full mr-3 flex-row-reverse text-right'
                    : 'left-full ml-3 flex-row text-left'
                } inline-flex items-start gap-2 rounded-xl border bg-[#0B0E1D]/94 backdrop-blur-md px-2.5 py-2 transition-all duration-200 cursor-pointer min-w-[175px] max-w-[240px] sm:min-w-[215px] sm:max-w-[300px] ${cardBorderCls} ${
                  showFullCard
                    ? 'animate-mango-pop opacity-100 scale-100'
                    : 'pointer-events-none opacity-0 scale-95 group-hover/pin:opacity-100 group-hover/pin:scale-100 group-hover/pin:pointer-events-auto'
                }`}
              >
                <span
                  className={`shrink-0 flex items-center justify-center w-6.5 h-6.5 rounded-md text-xs font-extrabold shadow-sm ${badgeCls}`}
                >
                  {isGeneralComment ? <Pin className="w-3.5 h-3.5" /> : (displayNum ?? '•')}
                </span>
                <span className="flex flex-col min-w-0">
                  {isGeneralComment && (
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#FFC557] mb-0.5 leading-none">
                      Comentario general
                    </span>
                  )}
                  <span className="text-[12px] sm:text-[13px] font-medium leading-[1.35] text-zinc-50 line-clamp-3 break-words">
                    {snippet}
                  </span>
                </span>
              </button>
            ) : (
              showFullCard && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectComment(comment);
                  }}
                  className={`absolute ${alignVerticalClass} ${
                    unfoldLeft ? 'right-full mr-2.5' : 'left-full ml-2.5'
                  } flex items-center justify-center w-7 h-7 rounded-lg text-xs font-extrabold border border-white/60 shadow-lg cursor-pointer ${badgeCls}`}
                >
                  {displayNum ?? '•'}
                </button>
              )
            )}
          </div>
        );
      })}

      {/* Draft new pin */}
      {draftPin && (
        <div
          style={{
            left: `${draftPin.x * 100}%`,
            top: `${draftPin.y * 100}%`,
          }}
          className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none z-20"
        >
          <span className="absolute inset-0 rounded-full bg-[#FF6F57] animate-ping opacity-60" />
          <div className="relative w-8 h-8 rounded-full bg-[#FF6F57] border-2 border-white text-white font-bold text-sm flex items-center justify-center shadow-xl">
            +
          </div>
        </div>
      )}

      {/* Pop-out vanish ghost when an unused draft pin is dismissed */}
      {vanishingPin && !draftPin && (
        <div
          style={{
            left: `${vanishingPin.x * 100}%`,
            top: `${vanishingPin.y * 100}%`,
          }}
          className="animate-mango-pin-popout absolute pointer-events-none z-20"
        >
          <div className="w-8 h-8 rounded-full bg-[#FF6F57]/90 border-2 border-white text-white font-bold text-sm flex items-center justify-center shadow-xl">
            ×
          </div>
        </div>
      )}
    </div>
  );
}
