/** Colours sampled from the reference images. */
export interface MascotPalette {
  fur: number;
  furRoot: number;
  furRim: number;
  face: number;
  blush: number;
}

export const uppuPalette: MascotPalette = {
  fur: 0xffe5cc,
  furRoot: 0xcfa98a,
  furRim: 0xffe3c4,
  face: 0xffd0b2,
  blush: 0xff8f86,
};

export const bubPalette: MascotPalette = {
  fur: 0xffb0bd,
  furRoot: 0xd97c8c,
  furRim: 0xffc9d6,
  face: 0xffddcb,
  blush: 0xff8d9b,
};
