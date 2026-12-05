import type { CourseDiscovery } from '@/features/discoveries/catalog';

type Experiment = {
  min: number;
  max: number;
  initial: number;
  step: number;
  scale: number;
  values: (value: number) => readonly [number, number];
};

// Pure illustrative models. No API calls, persistence or grading.
export const discoveryExperiments = {
  cinema: { min: 12, max: 60, initial: 24, step: 6, scale: 600, values: (fps: number) => [10 * fps, 240] },
  mechanicalEngineering: { min: 15, max: 60, initial: 45, step: 5, scale: 120, values: (teeth: number) => [120, 120 * 15 / teeth] },
  mathematics: { min: 0, max: 20, initial: 10, step: 1, scale: 100, values: (units: number) => [5 * units, 100] },
  logistics: { min: 1, max: 10, initial: 4, step: 1, scale: 80, values: (days: number) => [8 * days, 80] },
  production: { min: 5, max: 25, initial: 12, step: 1, scale: 25, values: (capacity: number) => [Math.min(20, 15, capacity), 15] },
  astronomy: { min: 1, max: 30, initial: 10, step: 1, scale: 100, values: (radius: number) => [radius ** 2 / 100, 100 - radius ** 2 / 100] },
  electronics: { min: 0, max: 10, initial: 5, step: 1, scale: 100, values: (voltage: number) => [10 * voltage, 100] },
  biology: { min: 0, max: 100, initial: 40, step: 5, scale: 100, values: (gc: number) => [gc, 100 - gc] },
  economy: { min: 0, max: 20, initial: 8, step: 1, scale: 100, values: (price: number) => [100 - 5 * price, 5 * price] },
  computing: { min: 16, max: 256, initial: 64, step: 16, scale: 256, values: (size: number) => [size, Math.floor(Math.log2(size)) + 1] },
  networking: { min: 24, max: 30, initial: 26, step: 1, scale: 256, values: (prefix: number) => [2 ** (32 - prefix), 2 ** (32 - prefix) - 2] },
} satisfies Partial<Record<CourseDiscovery, Experiment>>;

export type ExperimentId = keyof typeof discoveryExperiments;

export function hasDiscoveryExperiment(discovery: CourseDiscovery): discovery is ExperimentId {
  return Object.prototype.hasOwnProperty.call(discoveryExperiments, discovery);
}
