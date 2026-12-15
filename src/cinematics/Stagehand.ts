import gsap from 'gsap';

/**
 * Runs every story tween. After `cancel()` the tweens stop and their promises never
 * settle, so an interrupted scene simply ends where it was.
 */
export class Stagehand {
  private readonly running = new Set<gsap.core.Tween>();

  to(target: gsap.TweenTarget, vars: gsap.TweenVars): Promise<void> {
    return new Promise((resolve) => {
      // Created paused, because a zero-length tween would otherwise finish inside this call.
      const tween = gsap.to(target, {
        paused: true,
        ease: 'sine.inOut',
        overwrite: 'auto',
        ...vars,
        onComplete: () => {
          this.running.delete(tween);
          resolve();
        },
      });
      this.running.add(tween);
      tween.play();
    });
  }

  wait(seconds: number): Promise<void> {
    return this.to({}, { duration: seconds, overwrite: false });
  }

  cancel(): void {
    for (const tween of this.running) tween.kill();
    this.running.clear();
  }
}
