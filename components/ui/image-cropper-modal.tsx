"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Crop, RotateCcw, X, ZoomIn } from "lucide-react";
import { Button } from "@/components/ui/button";

export type ImageCropSpec = {
  title: string;
  aspect: number; // width / height (e.g., 1 for logo, 16 / 6 for storefront banner)
  outputWidth: number;
  outputHeight: number;
  fileName: string;
};

export function ImageCropperModal({
  file,
  spec,
  onCancel,
  onApply,
}: {
  file: File;
  spec: ImageCropSpec;
  onCancel: () => void;
  onApply: (croppedFile: File, previewUrl: string) => void;
}) {
  const imageUrl = useMemo(() => URL.createObjectURL(file), [file]);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [applying, setApplying] = useState(false);

  const dragStartRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(
    null
  );
  const frameRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    return () => {
      URL.revokeObjectURL(imageUrl);
    };
  }, [imageUrl]);

  function clampOffset(
    nextX: number,
    nextY: number,
    currentZoom: number,
    nat: { w: number; h: number } | null
  ) {
    const frame = frameRef.current;
    if (!frame || !nat) return { x: nextX, y: nextY };

    const fw = frame.clientWidth;
    const fh = frame.clientHeight;
    const baseScale = Math.max(fw / nat.w, fh / nat.h);
    const drawnW = nat.w * baseScale * currentZoom;
    const drawnH = nat.h * baseScale * currentZoom;

    const maxX = Math.max(0, (drawnW - fw) / 2);
    const maxY = Math.max(0, (drawnH - fh) / 2);

    return {
      x: Math.min(maxX, Math.max(-maxX, nextX)),
      y: Math.min(maxY, Math.max(-maxY, nextY)),
    };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      ox: offset.x,
      oy: offset.y,
    };
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragging || !dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setOffset(
      clampOffset(
        dragStartRef.current.ox + dx,
        dragStartRef.current.oy + dy,
        zoom,
        naturalSize
      )
    );
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setDragging(false);
    dragStartRef.current = null;
  }

  function handleZoomChange(nextZoom: number) {
    setZoom(nextZoom);
    setOffset((prev) => clampOffset(prev.x, prev.y, nextZoom, naturalSize));
  }

  async function handleConfirmCrop() {
    const img = imgRef.current;
    const frame = frameRef.current;
    if (!img || !frame || !naturalSize) return;

    setApplying(true);
    try {
      const fw = frame.clientWidth;
      const fh = frame.clientHeight;
      const baseScale = Math.max(fw / naturalSize.w, fh / naturalSize.h);
      const totalScale = baseScale * zoom;

      const drawnW = naturalSize.w * totalScale;
      const drawnH = naturalSize.h * totalScale;
      const imgLeftInFrame = (fw - drawnW) / 2 + offset.x;
      const imgTopInFrame = (fh - drawnH) / 2 + offset.y;

      const srcX = Math.max(0, -imgLeftInFrame / totalScale);
      const srcY = Math.max(0, -imgTopInFrame / totalScale);
      const srcW = Math.min(naturalSize.w - srcX, fw / totalScale);
      const srcH = Math.min(naturalSize.h - srcY, fh / totalScale);

      const canvas = document.createElement("canvas");
      canvas.width = spec.outputWidth;
      canvas.height = spec.outputHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(
        img,
        srcX,
        srcY,
        srcW,
        srcH,
        0,
        0,
        spec.outputWidth,
        spec.outputHeight
      );

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/jpeg", 0.9)
      );

      if (!blob) return;

      const croppedFile = new File([blob], spec.fileName, {
        type: "image/jpeg",
        lastModified: Date.now(),
      });
      const previewUrl = URL.createObjectURL(blob);
      onApply(croppedFile, previewUrl);
    } finally {
      setApplying(false);
    }
  }

  const baseFrameStyle: React.CSSProperties =
    spec.aspect === 1
      ? { width: "min(300px, 78vw)", aspectRatio: "1 / 1" }
      : { width: "min(520px, 84vw)", aspectRatio: `${spec.aspect}` };

  // Compute CSS dimensions so the image covers the crop frame at zoom=1
  const imgStyle: React.CSSProperties = (() => {
    if (!naturalSize) {
      return { opacity: 0 };
    }
    const imgRatio = naturalSize.w / naturalSize.h;
    const widthDriven = imgRatio < spec.aspect;
    return {
      position: "absolute",
      left: "50%",
      top: "50%",
      width: widthDriven ? `${100 * zoom}%` : "auto",
      height: widthDriven ? "auto" : `${100 * zoom}%`,
      maxWidth: "none",
      maxHeight: "none",
      transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
      userSelect: "none",
      pointerEvents: "none",
    };
  })();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={spec.title}
    >
      <div className="w-full max-w-xl rounded-3xl border border-border-warm bg-surface p-5 shadow-2xl sm:p-6 space-y-5">
        <div className="flex items-center justify-between gap-3 border-b border-border-warm pb-3">
          <div className="flex items-center gap-2">
            <Crop className="h-4 w-4 text-accent" />
            <h3 className="font-display text-lg font-bold text-foreground">
              {spec.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl p-1.5 text-muted hover:bg-surface-muted hover:text-foreground cursor-pointer"
            aria-label="Close cropper"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="text-xs text-muted">
          Drag the photo to reposition and use the slider to zoom in or out.
        </p>

        <div className="flex justify-center">
          <div
            ref={frameRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={baseFrameStyle}
            className={`relative overflow-hidden rounded-2xl border-2 border-accent bg-[#2B1810] touch-none select-none ${
              dragging ? "cursor-grabbing" : "cursor-grab"
            }`}
          >
            {imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                ref={imgRef}
                src={imageUrl}
                alt="Crop preview"
                style={imgStyle}
                draggable={false}
                onLoad={(e) => {
                  const target = e.currentTarget;
                  setNaturalSize({
                    w: target.naturalWidth,
                    h: target.naturalHeight,
                  });
                }}
              />
            ) : null}

            {/* Subtle rule-of-thirds overlay */}
            <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
              <div className="border-r border-b border-white/15" />
              <div className="border-r border-b border-white/15" />
              <div className="border-b border-white/15" />
              <div className="border-r border-b border-white/15" />
              <div className="border-r border-b border-white/15" />
              <div className="border-b border-white/15" />
              <div className="border-r border-white/15" />
              <div className="border-r border-white/15" />
              <div />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <ZoomIn className="h-4 w-4 shrink-0 text-muted" />
          <input
            type="range"
            min="1"
            max="3"
            step="0.05"
            value={zoom}
            onChange={(e) => handleZoomChange(Number(e.target.value))}
            aria-label="Zoom"
            className="w-full accent-accent cursor-pointer"
          />
          <span className="w-10 text-right font-mono text-xs text-muted">
            {zoom.toFixed(1)}x
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setZoom(1);
              setOffset({ x: 0, y: 0 });
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </Button>
        </div>

        <div className="flex justify-end gap-2 border-t border-border-warm pt-4">
          <Button type="button" variant="outline" onClick={onCancel} disabled={applying}>
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleConfirmCrop}
            disabled={applying || !naturalSize}
          >
            <Check className="h-4 w-4" />
            {applying ? "Cropping..." : "Apply Crop"}
          </Button>
        </div>
      </div>
    </div>
  );
}
