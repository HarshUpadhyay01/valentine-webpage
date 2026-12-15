import * as THREE from 'three';

/** The only animation loop in the app. Everything per-frame is driven from here. */
export class RenderLoop {
  private readonly timer = new THREE.Timer();

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    private readonly onFrame: (delta: number, elapsed: number) => void,
  ) {
    this.timer.connect(document); // freezes the delta while the tab is hidden
  }

  start(): void {
    this.renderer.setAnimationLoop((time) => {
      this.timer.update(time);
      this.onFrame(this.timer.getDelta(), this.timer.getElapsed());
    });
  }

  dispose(): void {
    this.renderer.setAnimationLoop(null);
    this.timer.dispose();
  }
}
