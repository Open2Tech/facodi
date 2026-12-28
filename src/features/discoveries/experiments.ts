import type { CourseDiscovery } from '@/features/discoveries/catalog';

type Experiment = {
  translationKey?: string;
  min: number;
  max: number;
  initial: number;
  step: number;
  scale: number;
  values: (value: number) => readonly [number, number];
};

// Shared quantitative models for related disciplines; each retains its own discovery ID.
const breakEven: Experiment = { translationKey: 'accounting', min: 0, max: 100, initial: 50, step: 5, scale: 1000, values: (units: number) => [10 * units, 300 + 7 * units] };
const conversion: Experiment = { translationKey: 'marketing', min: 0, max: 100, initial: 20, step: 5, scale: 100, values: (actions: number) => [actions, 100 - actions] };
const imageScale: Experiment = { translationKey: 'design', min: 25, max: 100, initial: 50, step: 5, scale: 100, values: (percent: number) => [percent, percent ** 2 / 100] };
const beam: Experiment = { min: 0, max: 10, initial: 5, step: 1, scale: 100, values: (x: number) => [100 - 10 * x, 10 * x] };
const dilution: Experiment = { translationKey: 'biochemistry', min: 1, max: 10, initial: 4, step: 1, scale: 100, values: (factor: number) => [100 / factor, 100] };
const signal: Experiment = { translationKey: 'biomedicine', min: 1, max: 20, initial: 10, step: 1, scale: 200, values: (hz: number) => [10 * hz, 200] };
const mixing: Experiment = { min: 0, max: 100, initial: 50, step: 5, scale: 35, values: (percent: number) => [35 * percent / 100, 35] };
const survey: Experiment = { translationKey: 'psychology', min: 0, max: 100, initial: 60, step: 5, scale: 100, values: (yes: number) => [yes, 100 - yes] };
const motion: Experiment = { min: 1, max: 10, initial: 4, step: 1, scale: 100, values: (speed: number) => [10 * speed, 100] };
const discount: Experiment = { translationKey: 'schoolBrazil', min: 0, max: 40, initial: 20, step: 5, scale: 100, values: (d: number) => [100 * (1 - d / 100) ** 2, 100 - 2 * d] };
const occupancy: Experiment = { translationKey: 'hotelManagement', min: 0, max: 50, initial: 35, step: 5, scale: 100, values: (rooms: number) => [2 * rooms, 100 - 2 * rooms] };
const transfer: Experiment = { translationKey: 'webInformatics', min: 10, max: 100, initial: 50, step: 10, scale: 80, values: (mbps: number) => [800 / mbps, 8] };
const mapScale: Experiment = { min: 1, max: 10, initial: 5, step: 1, scale: 100, values: (cm: number) => [10 * cm, 100] };

// Pure illustrative models. No API calls, persistence or grading.
export const discoveryExperiments = {
  accounting: breakEven,
  management: breakEven,
  businessManagement: breakEven,
  administration: breakEven,
  marketing: conversion,
  positioning: conversion,
  communication: conversion,
  design: imageScale,
  modeling: imageScale,
  civil: beam,
  biochemistry: dilution,
  biotechnology: dilution,
  bioengineering: dilution,
  biomedicine: signal,
  neuroscience: signal,
  marineBiology: mixing,
  psychology: survey,
  education: survey,
  sports: motion,
  schoolBrazil: discount,
  schoolPortugal: discount,
  hotelManagement: occupancy,
  tourism: occupancy,
  webInformatics: transfer,
  technicalInformatics: transfer,
  computerEngineering: transfer,
  heritage: mapScale,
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

/** Related discoveries share a model and its identical localized explanation. */
export function discoveryExperimentTranslationKey(id: ExperimentId): string {
  const model: Experiment = discoveryExperiments[id];
  return model.translationKey ?? id;
}

export function hasDiscoveryExperiment(discovery: CourseDiscovery): discovery is ExperimentId {
  return Object.prototype.hasOwnProperty.call(discoveryExperiments, discovery);
}
