import { useRef, useState } from "react";

type Props = {
  photoUrl: string;
  stampUrl: string;
  /** Size of the stamp image itself, in pixels. */
  stampWidth: number;
  stampHeight: number;
  /** Stamp size in percent (100 = original size). */
  scale: number;
  x: number;
  y: number;
  onMove: (x: number, y: number) => void;
  onScale: (scale: number) => void;
  resizeLabel: string;
};

type Drag =
  | { kind: "move"; offX: number; offY: number }
  | { kind: "resize" };

/**
 * Shows the sample photo scaled to fit, with the stamp on top at (x, y)
 * in real photo pixels. Drag the stamp, or click anywhere, to move it;
 * drag the corner handle to make it smaller or bigger.
 */
export function StampPreview({
  photoUrl,
  stampUrl,
  stampWidth,
  stampHeight,
  scale,
  x,
  y,
  onMove,
  onScale,
  resizeLabel,
}: Props) {
  const photoRef = useRef<HTMLImageElement>(null);
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const drag = useRef<Drag | null>(null);

  const w = Math.max(1, Math.round((stampWidth * scale) / 100));
  const h = Math.max(1, Math.round((stampHeight * scale) / 100));

  // Converts a pointer position into photo pixel coordinates.
  const toPhoto = (clientX: number, clientY: number) => {
    const img = photoRef.current;
    if (!img || !natural) return null;
    const rect = img.getBoundingClientRect();
    const k = natural.w / rect.width;
    return { px: (clientX - rect.left) * k, py: (clientY - rect.top) * k };
  };

  const resizeTo = (px: number) => {
    // Keeps the top-left corner fixed and the proportions locked.
    const next = ((px - x) / stampWidth) * 100;
    onScale(Math.min(1000, Math.max(1, Math.round(next))));
  };

  const onPointerDown = (e: React.PointerEvent) => {
    const p = toPhoto(e.clientX, e.clientY);
    if (!p) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    if ((e.target as HTMLElement).dataset.handle) {
      drag.current = { kind: "resize" };
      return;
    }
    const onStamp = p.px >= x && p.px <= x + w && p.py >= y && p.py <= y + h;
    // Grab the stamp where it was clicked; clicking elsewhere centres it there.
    const d = onStamp ? { offX: p.px - x, offY: p.py - y } : { offX: w / 2, offY: h / 2 };
    drag.current = { kind: "move", ...d };
    onMove(Math.round(p.px - d.offX), Math.round(p.py - d.offY));
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const p = toPhoto(e.clientX, e.clientY);
    if (!p) return;
    if (d.kind === "resize") resizeTo(p.px);
    else onMove(Math.round(p.px - d.offX), Math.round(p.py - d.offY));
  };

  const pct = (v: number, total: number) => `${(v / total) * 100}%`;

  return (
    <div
      className="relative inline-block max-h-full cursor-crosshair touch-none select-none"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={() => (drag.current = null)}
    >
      <img
        ref={photoRef}
        src={photoUrl}
        draggable={false}
        className="block max-h-[calc(100vh-18rem)] max-w-full rounded-md object-contain"
        onLoad={(e) =>
          setNatural({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })
        }
      />
      {natural && (
        <div
          className="pointer-events-none absolute outline-1 outline-primary/60 outline-dashed"
          style={{
            left: pct(x, natural.w),
            top: pct(y, natural.h),
            width: pct(w, natural.w),
            height: pct(h, natural.h),
          }}
        >
          <img src={stampUrl} draggable={false} className="size-full" />
          <span
            data-handle="resize"
            title={resizeLabel}
            className="pointer-events-auto absolute -right-1.5 -bottom-1.5 size-3 cursor-nwse-resize rounded-sm border border-white bg-primary shadow"
          />
        </div>
      )}
      {natural && (
        <div className="absolute right-2 bottom-2 rounded bg-black/60 px-2 py-0.5 text-xs text-white">
          {natural.w} × {natural.h} px
        </div>
      )}
    </div>
  );
}
