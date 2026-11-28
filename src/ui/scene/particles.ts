export interface Particle {
  alive: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Gravity, in px/s². */
  g: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  /** Free slot for scenes (shape id, target index...). */
  kind: number;
}

export type ParticleInit = Partial<Omit<Particle, 'alive'>> & { x: number; y: number };

/** Fixed-size pool: spawning never allocates, and the cap follows the particle setting. */
export class ParticlePool {
  private readonly items: Particle[] = [];
  private cap: number;
  private live = 0;

  constructor(cap: number) {
    this.cap = cap;
  }

  setCap(cap: number): void {
    this.cap = cap;
    if (cap === 0) this.clear();
  }

  get count(): number {
    return this.live;
  }

  get capacity(): number {
    return this.cap;
  }

  spawn(init: ParticleInit): boolean {
    if (this.live >= this.cap) return false;
    let p = this.items.find((item) => !item.alive);
    if (!p) {
      p = {
        alive: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        g: 0,
        life: 0,
        maxLife: 1,
        size: 2,
        color: '#fff',
        kind: 0,
      };
      this.items.push(p);
    }
    p.alive = true;
    p.x = init.x;
    p.y = init.y;
    p.vx = init.vx ?? 0;
    p.vy = init.vy ?? 0;
    p.g = init.g ?? 0;
    p.maxLife = init.maxLife ?? init.life ?? 1;
    p.life = init.life ?? p.maxLife;
    p.size = init.size ?? 2;
    p.color = init.color ?? '#fff';
    p.kind = init.kind ?? 0;
    this.live++;
    return true;
  }

  update(dt: number): void {
    for (const p of this.items) {
      if (!p.alive) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.alive = false;
        this.live--;
        continue;
      }
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  each(fn: (p: Particle) => void): void {
    for (const p of this.items) if (p.alive) fn(p);
  }

  /** Default look: a fading dot. Scenes can draw their own with `each`. */
  draw(ctx: CanvasRenderingContext2D): void {
    for (const p of this.items) {
      if (!p.alive) continue;
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  clear(): void {
    for (const p of this.items) p.alive = false;
    this.live = 0;
  }
}

export const PARTICLE_CAPS = { off: 0, low: 150, high: 600 } as const;
