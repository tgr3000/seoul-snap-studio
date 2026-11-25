// One Euro Filter (Casiez et al. 2012): smoothing adaptif.
// Saat diam: cutoff rendah -> tidak bergetar. Saat bergerak cepat: cutoff naik -> tidak tertinggal.
export class OneEuro {
  private xPrev: number | undefined;
  private dxPrev = 0;
  private tPrev = 0;
  constructor(private minCutoff = 1.6, private beta = 40, private dCutoff = 1.0) {}
  private static alpha(cutoff: number, dt: number) { const tau = 1 / (2 * Math.PI * cutoff); return 1 / (1 + tau / dt); }
  filter(x: number, tMs: number): number {
    if (this.xPrev === undefined) { this.xPrev = x; this.tPrev = tMs; return x; }
    const dt = Math.max((tMs - this.tPrev) / 1000, 1e-3);
    const dx = (x - this.xPrev) / dt;
    const aD = OneEuro.alpha(this.dCutoff, dt);
    this.dxPrev = aD * dx + (1 - aD) * this.dxPrev;
    const a = OneEuro.alpha(this.minCutoff + this.beta * Math.abs(this.dxPrev), dt);
    this.xPrev = a * x + (1 - a) * this.xPrev; this.tPrev = tMs;
    return this.xPrev;
  }
  reset() { this.xPrev = undefined; this.dxPrev = 0; }
}
