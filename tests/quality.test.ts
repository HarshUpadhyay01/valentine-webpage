import { describe, expect, it } from 'vitest';
import { chooseQuality } from '../src/core/QualityManager';

describe('quality selection', () => {
  it('matches detail to the device', () => {
    expect(chooseQuality({ coarsePointer: false, cores: 10 })).toBe('high');
    expect(chooseQuality({ coarsePointer: true, cores: 8 })).toBe('balanced');
    expect(chooseQuality({ coarsePointer: true, cores: 4 })).toBe('low');
  });
});
