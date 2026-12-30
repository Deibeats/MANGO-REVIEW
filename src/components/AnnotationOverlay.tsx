'use client';

import React, { useRef, useState } from 'react';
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

      {/* Existing comment pins (exact frame match or active selected comment) + compact change caption */}
      {visibleComments.map((comment) => {
        if (comment.pin_x == null || comment.pin_y == null) return null;
        const isActive = comment.id === activeCommentId;
        const displayNum = timelineNumbers?.[comment.id] ?? comment.pin_number;
        const cleanCaption = comment.body
          .replace(/^\[(Sugerencia|Prioridad alta|Prioridad media|Prioridad baja)\]\s*/i, '')
          .replace(/\s+/g, ' ')
          .trim();
        const showCaptionLeft = comment.pin_x > 0.56;
        const showCaptionAlways = isActive || visibleComments.length === 1;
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
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectComment(comment);
              }}
              title={`#${displayNum ?? ''} ${comment.author_name}: ${cleanCaption}`}
              className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center text-sm sm:text-base font-extrabold shadow-xl border-2 transition cursor-pointer ${
                isActive
                  ? 'bg-[#FFC557] text-[#14172E] border-white scale-110 ring-4 ring-[#FF6F57]/50'
                  : comment.resolved
                    ? 'bg-emerald-500/85 text-[#14172E] border-white/85 opacity-85 hover:opacity-100'
                    : 'bg-[#FF6F57] text-white border-white hover:scale-110'
              }`}
            >
              {displayNum ?? '•'}
            </button>

            {/* Compact floating change caption right next to the pin (desktop & mobile) */}
            {cleanCaption && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectComment(comment);
                }}
                className={`absolute top-1/2 -translate-y-1/2 ${
                  showCaptionLeft ? 'right-full mr-2 text-right' : 'left-full ml-2 text-left'
                } max-w-[145px] sm:max-w-[215px] rounded-lg border border-[#FFC557]/40 bg-[#0B0E1C]/90 backdrop-blur-md px-2 py-1 text-[10px] sm:text-[11px] font-medium leading-snug text-zinc-100 shadow-[0_6px_18px_rgba(0,0,0,0.75)] transition-opacity cursor-pointer ${
                  showCaptionAlways
                    ? 'opacity-100'
                    : 'pointer-events-none opacity-0 group-hover/pin:opacity-100 group-hover/pin:pointer-events-auto'
                }`}
              >
                <span className="line-clamp-2">{cleanCaption}</span>
              </button>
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
    </div>
  );
}
