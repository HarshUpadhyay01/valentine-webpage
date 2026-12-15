import { buildMascot } from './CharacterBuilder';
import { uppuPalette } from './CharacterMaterials';
import type { CharacterRig } from './CharacterRig';

export const createUppu = (furLayers: number): CharacterRig => buildMascot(uppuPalette, furLayers);
