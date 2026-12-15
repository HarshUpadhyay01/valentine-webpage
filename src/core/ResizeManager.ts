import type * as THREE from 'three';

const SAMPLE = 45;
const SLOW = 1 / 45;
const SMALLEST = 0.5;

/** Keeps the canvas matched to the window, and softens the picture before it lets it stutter. */
export class ResizeManager {
  private scale = 1;
  private frames = 0;
  private seconds = 0;

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    private readonly maxPixelRatio: number,
    private readonly onResize: (aspect: number) => void,
  ) {
    window.addEventListener('resize', this.apply);
    this.apply();
  }

  private readonly apply = (): void => {
    const { innerWidth: width, innerHeight: height } = window;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.maxPixelRatio) * this.scale);
    this.renderer.setSize(width, height, false); // CSS sizes the canvas
    this.onResize(width / height);
  };

  /** Lowers the resolution one step when frames stay slow. It never raises it, to avoid flicker. */
  measure(delta: number): void {
    if (delta > 0.25) return; // a one-off pause, not a slow device
    this.frames++;
    this.seconds += delta;
    if (this.frames < SAMPLE) return;
    const slow = this.seconds / this.frames > SLOW;
    this.frames = this.seconds = 0;
    if (slow && this.scale > SMALLEST) {
      this.scale = Math.max(SMALLEST, this.scale * 0.85);
      this.apply();
    }
  }

  dispose(): void {
    window.removeEventListener('resize', this.apply);
  }
}
