import { choices, dialogue } from '../storytelling/DialogueContent';
import type { SceneBeats } from './StoryContext';

export const apologyScene: SceneBeats<
  'apologyDialogue' | 'apologyChoice' | 'apologyNotYet' | 'apologyAccepted'
> = ({ act, camera, uppu, bub, talk }) => ({
  async apologyDialogue() {
    await uppu.holdHands();
    await talk.play(dialogue.apology);
    return 'BEAT_COMPLETED';
  },

  // Both stay in frame while she decides.
  apologyChoice: () =>
    talk.ask(dialogue.apologyQuestion, choices.apology, {
      shot: { x: 0, around: 0.2, width: 4.3, height: 3.5 },
    }),

  async apologyNotYet() {
    void uppu.relax(1);
    return talk.ask(dialogue.apologyNotYet, choices.ready);
  },

  async apologyAccepted() {
    void uppu.relax(0.8);
    await talk.play(dialogue.apologyYes);
    void camera.move({ x: 0, y: 1.4, around: 0, width: 4.4, height: 3.5 }, 1);
    void bub.to({ joy: 1, tilt: 0.1 }, 0.4);
    void uppu.to({ leftOut: 1.5, rightOut: 1.5, joy: 1 }, 0.25);
    await uppu.hop(3);
    void uppu.relax(0.6);
    await act.wait(0.3);
    await talk.say(dialogue.afterJump);
    return 'BEAT_COMPLETED';
  },
});
