import { HERO } from '../environment/switzerland/framing';
import { hillHeight } from '../environment/switzerland/Hill';
import type { Shot } from '../cinematics/CameraDirector';
import { dialogue } from '../storytelling/DialogueContent';
import { SEAT, type SceneBeats } from './StoryContext';
import * as THREE from 'three';

/** The approved last frame, written as a shot: the camera ends exactly on HERO. */
const DEPTH = 28;
const distance = DEPTH / Math.cos(HERO.pitch);
export const HERO_HALF_WIDTH = 0.27;
export const finalShot: Shot = {
  x: HERO.position.x,
  y: HERO.position.y + Math.tan(HERO.pitch) * DEPTH,
  z: HERO.position.z - DEPTH,
  around: 0,
  above: -HERO.pitch,
  width: 2 * HERO_HALF_WIDTH * distance,
  height: 2 * Math.tan(THREE.MathUtils.degToRad(HERO.fov / 2)) * distance,
  lens: 1,
};

export const promiseScene: SceneBeats<'sittingTogether' | 'promiseDialogue' | 'finale'> = ({
  act, camera, uppu, bub, heart, ui, talk, audio, showFrameRocks, restart,
}) => {
  const ground = hillHeight(SEAT.x, SEAT.z);
  return {
    async sittingTogether() {
      void camera.move({ y: ground + 1.35, around: -0.05, width: 4.3, height: 3.6 }, 3);
      void uppu.to({ leftFwd: 0.35, rightFwd: 0.35 }, 1.5);
      void act.wait(0.35).then(() => bub.to({ sit: 1 }, 1.5));
      await uppu.to({ sit: 1 }, 1.5);
      await act.wait(0.8);
      return 'BEAT_COMPLETED';
    },

    async promiseDialogue() {
      const [mistakes, promise, special, love] = dialogue.promise;
      audio.setMood('promise');
      void uppu.turn(0.55, 1.4);
      void camera.move({ x: SEAT.x, y: ground + 1.35, around: 0.16, width: 4, height: 3.3 }, 7);
      await talk.say(mistakes, { shot: false });
      void camera.move({ x: SEAT.x - 0.5, y: ground + 1.38, around: 0.4, width: 3.6, height: 3 }, 6);
      await talk.say(promise, { shot: false });
      void bub.turn(-0.3, 1.2);
      void camera.move({ x: SEAT.x + 0.35, y: ground + 1.35, around: 0.12, width: 3.7, height: 3 }, 5);
      await talk.say(special, { shot: false });
      void act.to(heart, { glow: 1, duration: 1.5 });
      void uppu.to({ lean: -0.06 }, 1.4);
      void bub.to({ lean: 0.06, tilt: 0.16, joy: 1 }, 1.4);
      void camera.move({ x: SEAT.x, y: ground + 1.35, around: 0, width: 3.6, height: 3 }, 4);
      await talk.say(love, { shot: false });
      return 'BEAT_COMPLETED';
    },

    async finale() {
      audio.setMood('finale');
      showFrameRocks(true);
      void uppu.turn(0.2, 3);
      void bub.turn(-0.2, 3);
      void uppu.to({ look: 0.15, joy: 1 }, 2);
      void bub.to({ look: -0.15 }, 2);
      void act.to(heart, { glow: 0.3, duration: 8 });
      await act.wait(1.2);
      await camera.move(finalShot, 11);
      audio.fadeMusic(16);
      await act.wait(3);
      ui.ending(restart);
      return new Promise(() => {}); // the last image holds until she chooses to watch again
    },
  };
};
