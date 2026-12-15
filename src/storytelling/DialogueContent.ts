import type { Feeling } from '../characters/CharacterController';

export type Speaker = 'uppu' | 'bub';
export const names: Record<Speaker, string> = { uppu: 'Uppu', bub: 'Bub' };

/** Who speaks, how it is said, and the words. */
export type Line = readonly [speaker: Speaker, feeling: Feeling, text: string];

export interface Choice<T extends string> {
  label: string;
  value: T;
}

/** Every word of the story lives here. */
export const dialogue = {
  psst: ['uppu', 'happy', 'Psst... Bub! Over here!'],
  hello: [
    ['bub', 'curious', 'Uppu? What are you up to?'],
    ['uppu', 'shy', 'I have something to tell you. I practised it in the mirror.'],
    ['bub', 'curious', 'How many times?'],
    ['uppu', 'shy', '...Eleven.'],
  ],
  apology: [
    ['uppu', 'sorry', "I know you're upset with me, Bub."],
    ['bub', 'calm', "I'm listening."],
    ['uppu', 'sorry', "I didn't always understand how you were feeling. And some things I did hurt you."],
  ],
  apologyQuestion: ['uppu', 'sorry', "I'm really, really sorry. Will you accept my apology?"],
  apologyNotYet: ['uppu', 'tender', "That's okay, Bub. Take all the time you need."],
  apologyYes: [
    ['bub', 'tender', 'Okay, Uppu. I accept your apology.'],
    ['uppu', 'happy', 'Really? I need to do one tiny happy jump!'],
  ],
  afterJump: ['bub', 'happy', 'That was three jumps.'],
  surprise: ['uppu', 'shy', 'Wait, I have something else. Close your eyes!'],
  reveal: [
    ['uppu', 'happy', 'Okay... open!'],
    ['bub', 'happy', 'Flowers! For me?'],
    ['uppu', 'tender', 'I picked the prettiest ones. You still win.'],
  ],
  flowerQuestion: ['uppu', 'shy', 'Would you like to have them?'],
  flowersNotYet: ['uppu', 'tender', "No rush at all. I'll keep them fresh for you."],
  flowersYes: ['bub', 'happy', 'Yes! Give, give, give!'],
  glowing: [
    ['uppu', 'curious', 'Um, Bub? Your heart is glowing.'],
    ['bub', 'curious', "Oh! It's all warm and tickly."],
  ],
  door: [
    ['bub', 'curious', 'Uppu... was that door always there?'],
    ['uppu', 'tender', "I can't take you everywhere right now..."],
    ['uppu', 'happy', '...but I can take you somewhere magical.'],
  ],
  doorQuestion: ['uppu', 'tender', 'Shall we?'],
  afterYou: ['uppu', 'happy', 'After you, Bub!'],
  arrival: [
    ['bub', 'happy', 'Whoa... is this Switzerland?'],
    ['uppu', 'happy', 'Our very own. Come, I saved us the best seat!'],
  ],
  promise: [
    ['uppu', 'tender', "I cannot promise that I'll never make mistakes."],
    ['uppu', 'tender', "But I promise that I'll listen, understand, respect your feelings and keep trying to become better."],
    ['uppu', 'tender', 'You are very special to me, Bub.'],
    ['uppu', 'tender', "I'm sorry. I love you."],
  ],
} as const satisfies Record<string, Line | readonly Line[]>;

/** Bub's answers. "Not yet" is always offered next to a yes. */
export const choices = {
  apology: [
    { label: 'I accept your apology ❤️', value: 'APOLOGY_ACCEPTED' },
    { label: 'Not yet', value: 'APOLOGY_NOT_YET' },
  ],
  flowers: [
    { label: 'Yes, please! ❤️', value: 'FLOWERS_ACCEPTED' },
    { label: 'Not yet', value: 'FLOWERS_NOT_YET' },
  ],
  door: [{ label: "Let's go! ❤️", value: 'DOOR_INVITATION_ACCEPTED' }],
  ready: [{ label: "I'm ready", value: 'READY_AGAIN' }],
} as const satisfies Record<string, readonly Choice<string>[]>;
