import { useEffect, useRef } from "react";
import { FrameId, STRIP_H, STRIP_W, renderStrip, type StripMode } from "./photoFrames";

type Props = { frame: FrameId; photos: (ImageBitmap | HTMLImageElement | HTMLCanvasElement | null)[]; width: number; className?: string; label?: string; mode?: StripMode };

/** Canvas photostrip: memakai renderStrip() yang sama dengan file unduhan. */
export function StripCanvas({ frame, photos, width, className, label, mode = "none" }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current; if (!c) return;
    const scale = width * Math.min(2, window.devicePixelRatio || 1) / STRIP_W;
    c.width = Math.round(STRIP_W * scale); c.height = Math.round(STRIP_H * scale);
    const ctx = c.getContext("2d"); if (ctx) renderStrip(ctx, frame, photos, c.width / STRIP_W, mode);
  }, [frame, photos, width, mode]);
  return <canvas ref={ref} className={className} data-frame={frame} {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })} style={{ width, height: width * STRIP_H / STRIP_W }} />;
}
