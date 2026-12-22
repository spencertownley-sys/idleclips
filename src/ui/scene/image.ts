/** A background image for a scene. Loads once; `ready` turns true when it can be drawn. */
export interface Plate {
  img: HTMLImageElement;
  ready: boolean;
}

const cache = new Map<string, Plate>();

export function loadPlate(src: string): Plate {
  const known = cache.get(src);
  if (known) return known;
  const img = new Image();
  const plate: Plate = { img, ready: false };
  img.decoding = 'async';
  img.onload = () => {
    plate.ready = true;
  };
  img.src = src;
  cache.set(src, plate);
  return plate;
}

/**
 * Draws an image to fill `w` x `h` like CSS `object-fit: cover`. `fx`, `fy` (0..1) choose which
 * part of the image stays in frame when it is cropped. Returns the mapping from image fractions
 * to canvas pixels so overlays can line up with features in the art.
 */
export function drawCover(
  ctx: CanvasRenderingContext2D,
  plate: Plate,
  w: number,
  h: number,
  fx = 0.5,
  fy = 0.5,
  fallback = '#F6F1E6',
): { x(u: number): number; y(v: number): number; scale: number } {
  if (!plate.ready) {
    ctx.fillStyle = fallback;
    ctx.fillRect(0, 0, w, h);
    return { x: (u) => u * w, y: (v) => v * h, scale: 1 };
  }
  const iw = plate.img.naturalWidth;
  const ih = plate.img.naturalHeight;
  const scale = Math.max(w / iw, h / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  const dx = (w - dw) * fx;
  const dy = (h - dh) * fy;
  ctx.drawImage(plate.img, dx, dy, dw, dh);
  return { x: (u) => dx + u * dw, y: (v) => dy + v * dh, scale };
}

/** Draws a sprite `width` wide with its bottom centre at (x, y). Returns its height. */
export function standSprite(
  ctx: CanvasRenderingContext2D,
  sprite: Plate,
  x: number,
  y: number,
  width: number,
): number {
  if (!sprite.ready) return 0;
  const height = (width * sprite.img.naturalHeight) / sprite.img.naturalWidth;
  ctx.drawImage(sprite.img, x - width / 2, y - height, width, height);
  return height;
}

/** Draws a sprite `width` wide, centred on (x, y) and turned `angle` radians from upright. */
export function turnSprite(
  ctx: CanvasRenderingContext2D,
  sprite: Plate,
  x: number,
  y: number,
  width: number,
  angle = 0,
): void {
  if (!sprite.ready) return;
  const height = (width * sprite.img.naturalHeight) / sprite.img.naturalWidth;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.drawImage(sprite.img, -width / 2, -height / 2, width, height);
  ctx.restore();
}
