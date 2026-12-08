import { useState } from 'react';
import { cn } from '@/lib/utils';

// The PokeAPI art is 96 px with an empty border and a drawing of ~30 to 96 px. Each file is measured once
// (GitHub sends Access-Control-Allow-Origin: *): 1:1 when the drawing fits the box, scaled down when not,
// centered on the drawing (DESIGN.md "Identidade").
type Box = { w: number; h: number; left: number; top: number; width: number; height: number };
const boxes = new Map<string, Box | null>();
let canvas: HTMLCanvasElement | null = null;

function measure(img: HTMLImageElement): Box | null {
  if (boxes.has(img.src)) return boxes.get(img.src)!;
  const w = img.naturalWidth, h = img.naturalHeight;
  canvas ??= document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const g = canvas.getContext('2d', { willReadFrequently: true })!;
  g.clearRect(0, 0, w, h); g.drawImage(img, 0, 0);
  let data: Uint8ClampedArray;
  try { data = g.getImageData(0, 0, w, h).data; } catch { return null; }
  let left = w, top = h, right = -1, bottom = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (data[(y * w + x) * 4 + 3] < 16) continue;
    if (x < left) left = x; if (x > right) right = x; if (y < top) top = y; if (y > bottom) bottom = y;
  }
  const box = right < 0 ? null : { w, h, left, top, width: right - left + 1, height: bottom - top + 1 };
  boxes.set(img.src, box);
  return box;
}

export function Sprite({ src, size, className, alt = '' }: { src: string; size: number; className?: string; alt?: string }) {
  const [style, setStyle] = useState<React.CSSProperties>({ width: size, height: size, left: 0, top: 0 });
  return (
    <span className={cn('relative block shrink-0 overflow-hidden', className)} style={{ width: size, height: size }}>
      <img
        src={src} alt={alt} loading="lazy" crossOrigin="anonymous" width={96} height={96}
        className="pixel absolute max-w-none" style={style}
        onLoad={event => {
          const box = measure(event.currentTarget);
          if (!box) return;
          const scale = Math.min(1, size / Math.max(box.width, box.height));
          const place = (value: number) => (scale === 1 ? Math.round(value) : value);
          setStyle({ width: place(box.w * scale), height: place(box.h * scale),
            left: place(size / 2 - (box.left + box.width / 2) * scale), top: place(size / 2 - (box.top + box.height / 2) * scale) });
        }}
      />
    </span>
  );
}
