export interface QualitySettings {
  maxPixelRatio: number;
  shadowMapSize: number;
  furLayers: number;
  grassTufts: number;
  leaves: number;
  petals: number;
}

export type QualityTier = 'high' | 'balanced' | 'low';

export const qualityTiers: Record<QualityTier, QualitySettings> = {
  high: { maxPixelRatio: 2, shadowMapSize: 2048, furLayers: 20, grassTufts: 110_000, leaves: 60_000, petals: 420 },
  balanced: { maxPixelRatio: 1.75, shadowMapSize: 1024, furLayers: 16, grassTufts: 50_000, leaves: 32_000, petals: 260 },
  low: { maxPixelRatio: 1.25, shadowMapSize: 1024, furLayers: 10, grassTufts: 24_000, leaves: 16_000, petals: 120 },
};

export interface DeviceInfo {
  coarsePointer: boolean;
  cores: number;
}

export function chooseQuality({ coarsePointer, cores }: DeviceInfo): QualityTier {
  if (cores <= 4) return 'low';
  return coarsePointer ? 'balanced' : 'high';
}

export function detectQuality(): QualitySettings {
  return qualityTiers[
    chooseQuality({
      coarsePointer: matchMedia('(pointer: coarse)').matches,
      cores: navigator.hardwareConcurrency,
    })
  ];
}
