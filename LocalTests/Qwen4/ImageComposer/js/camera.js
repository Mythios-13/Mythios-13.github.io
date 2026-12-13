// Infinite-canvas camera. screen = world * zoom + pan.
export class Camera {
  constructor() { this.panX = 0; this.panY = 0; this.zoom = 1; }

  toScreen(x, y) { return [x * this.zoom + this.panX, y * this.zoom + this.panY]; }
  toWorld(sx, sy) { return [(sx - this.panX) / this.zoom, (sy - this.panY) / this.zoom]; }

  panBy(dx, dy) { this.panX += dx; this.panY += dy; }

  // Zoom keeping the world point under (sx, sy) fixed. Clamp: 2% .. 3200%.
  zoomAt(sx, sy, factor) {
    const z = Math.min(32, Math.max(0.02, this.zoom * factor));
    const [wx, wy] = this.toWorld(sx, sy);
    this.zoom = z;
    this.panX = sx - wx * z;
    this.panY = sy - wy * z;
  }
}
