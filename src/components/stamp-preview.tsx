import { useRef, useState } from "react";

type Props = {
  photoUrl: string;
  stampUrl: string;
  stampWidth: number;
  stampHeight: number;
  x: number;
  y: number;
  onMove: (x: number, y: number) => void;
};

/**
 * Shows the sample photo scaled to fit, with the stamp on top at (x, y)
 * in real photo pixels. Drag the stamp, or click anywhere, to move it.
 */
export function StampPreview({ photoUrl, stampUrl, stampWidth, stampHeight, x, y, onMove }: Props) {
  const photoRef = useRef<HTMLImageElement>(null);
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const drag = useRef<{ offX: number; offY: number } | null>(null);

  // Converts a pointer position into photo pixel coordinates.
  const toPhoto = (clientX: number, clientY: number) => {
    const img = photoRef.current;
    if (!img || !natural) return null;
    const rect = img.getBoundingClientRect();
    const scale = natural.w / rect.width;
    return { px: (clientX - rect.left) * scale, py: (clientY - rect.top) * scale };
  };

  const onPointerDown = (e: React.PointerEvent) => {
    const p = toPhoto(e.clientX, e.clientY);
    if (!p) return;
    const onStamp = p.px >= x && p.px <= x + stampWidth && p.py >= y && p.py <= y + stampHeight;
    // Grab the stamp where it was clicked; clicking elsewhere centres it there.
    drag.current = onStamp
      ? { offX: p.px - x, offY: p.py - y }
      : { offX: stampWidth / 2, offY: stampHeight / 2 };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    onMove(Math.round(p.px - drag.current.offX), Math.round(p.py - drag.current.offY));
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    const p = toPhoto(e.clientX, e.clientY);
    if (p) onMove(Math.round(p.px - drag.current.offX), Math.round(p.py - drag.current.offY));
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
        className="block max-h-[calc(100vh-16rem)] max-w-full rounded-md object-contain"
        onLoad={(e) =>
          setNatural({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })
        }
      />
      {natural && (
        <img
          src={stampUrl}
          draggable={false}
          className="pointer-events-none absolute outline-1 outline-primary/60 outline-dashed"
          style={{
            left: pct(x, natural.w),
            top: pct(y, natural.h),
            width: pct(stampWidth, natural.w),
            height: pct(stampHeight, natural.h),
          }}
        />
      )}
      {natural && (
        <div className="absolute right-2 bottom-2 rounded bg-black/60 px-2 py-0.5 text-xs text-white">
          {natural.w} × {natural.h} px
        </div>
      )}
    </div>
  );
}
