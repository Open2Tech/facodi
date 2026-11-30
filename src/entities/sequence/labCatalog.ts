import type { SimulatorKind } from './simulator';
import type { ScienceSimulatorKind } from './scienceSimulator';
import type { CalculusSimulatorKind } from './calculusSimulator';
import type { AppliedSimulatorKind } from './appliedSimulator';

import type { ComputingSimulatorKind } from './computingSimulator';

export type LabKind = SimulatorKind | ScienceSimulatorKind | CalculusSimulatorKind | AppliedSimulatorKind | ComputingSimulatorKind;
export const LAB_AREAS = ['math', 'physics', 'statistics', 'biology', 'chemistry', 'economics', 'computing', 'management'] as const;
export type LabArea = typeof LAB_AREAS[number];
type LabEntry = { area: LabArea; title: string; description: string };
export const LAB_MODELS: Record<LabKind, LabEntry> = {
  quadratic: { area: 'math', title: 'sequences.simQuadratic', description: 'sequences.simQuadraticHelp' },
  vector_sum: { area: 'math', title: 'sequences.simVectors', description: 'sequences.simVectorsHelp' },
  linear_transform: { area: 'math', title: 'sequences.simLinear', description: 'sequences.simLinearHelp' },
  derivative: { area: 'math', title: 'calculusSimulator.derivative', description: 'calculusSimulator.derivativeHelp' },
  euler: { area: 'math', title: 'calculusSimulator.euler', description: 'calculusSimulator.eulerHelp' },
  riemann: { area: 'math', title: 'calculusSimulator.riemann', description: 'calculusSimulator.riemannHelp' },
  kinematics: { area: 'physics', title: 'scienceSimulator.kinematics', description: 'scienceSimulator.kinematicsHelp' },
  harmonic: { area: 'physics', title: 'scienceSimulator.harmonic', description: 'scienceSimulator.harmonicHelp' },
  first_law: { area: 'physics', title: 'appliedSimulator.firstLaw', description: 'appliedSimulator.firstLawHelp' },
  series_circuit: { area: 'physics', title: 'appliedSimulator.circuit', description: 'appliedSimulator.circuitHelp' },
  descriptive_stats: { area: 'statistics', title: 'appliedSimulator.descriptiveStats', description: 'appliedSimulator.descriptiveStatsHelp' },
  binomial: { area: 'statistics', title: 'scienceSimulator.binomial', description: 'scienceSimulator.binomialHelp' },
  bayes: { area: 'statistics', title: 'appliedSimulator.bayes', description: 'appliedSimulator.bayesHelp' },
  search_algorithms: { area: 'computing', title: 'computingSimulator.searchAlgorithms', description: 'computingSimulator.searchAlgorithmsHelp' },
  sort_comparison: { area: 'computing', title: 'computingSimulator.sortComparison', description: 'computingSimulator.sortComparisonHelp' },
  bubble_sort: { area: 'computing', title: 'computingSimulator.bubbleSort', description: 'computingSimulator.bubbleSortHelp' },
  break_even: { area: 'management', title: 'appliedSimulator.breakEven', description: 'appliedSimulator.breakEvenHelp' },
  market_equilibrium: { area: 'economics', title: 'appliedSimulator.marketEquilibrium', description: 'appliedSimulator.marketEquilibriumHelp' },
  ideal_gas: { area: 'chemistry', title: 'appliedSimulator.idealGas', description: 'appliedSimulator.idealGasHelp' },
  mendelian: { area: 'biology', title: 'scienceSimulator.mendelian', description: 'scienceSimulator.mendelianHelp' },
  population: { area: 'biology', title: 'sequences.simPopulation', description: 'sequences.simPopulationHelp' },
};
export const LAB_KINDS = Object.keys(LAB_MODELS) as LabKind[];
export function isLabKind(value: string | null): value is LabKind {
  return value !== null && Object.prototype.hasOwnProperty.call(LAB_MODELS, value);
}

/** Backward-compatible editorial metadata. Preserve the legacy model first; accept at most eight additional entries. */
export function sequenceLabKinds(metadata: unknown): LabKind[] {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) return [];
  const record = metadata as Record<string, unknown>;
  const extra = Array.isArray(record.simulators_v1) ? record.simulators_v1.slice(0,8) : [];
  const kinds = new Set<LabKind>();
  for (const model of [record.simulator_v1,...extra]) {
    if (!model || typeof model !== 'object' || Array.isArray(model)) continue;
    const {version,kind} = model as Record<string,unknown>;
    if (version===1 && typeof kind==='string' && isLabKind(kind)) kinds.add(kind);
  }
  return [...kinds];
}

/** Only actual public sequences already linked to the current UC may recommend a lab. */
export function unitLabGroups(
  sequences: readonly { slug: string; title: string; itemCount: number }[],
  assets: readonly { slug: string; metadata?: unknown }[],
) {
  const linked = new Map(assets.map(asset => [asset.slug, asset.metadata]));
  const groups = new Map<LabKind, { kind: LabKind; sequences: { slug: string; title: string }[] }>();
  for (const sequence of sequences) {
    if (sequence.itemCount <= 0) continue;
    const metadata = linked.get(sequence.slug);
    for (const kind of sequenceLabKinds(metadata)) {
      const group = groups.get(kind) ?? { kind, sequences: [] };
      if (!group.sequences.some(item => item.slug === sequence.slug)) group.sequences.push({ slug: sequence.slug, title: sequence.title });
      groups.set(kind, group);
    }
  }
  return LAB_KINDS.flatMap(kind => { const group = groups.get(kind); return group ? [group] : []; });
}

/** Search localized names, descriptions and area labels, ignoring accents and case. */
export function filterLabKinds(query:string,area:LabArea|'all',translate:(key:string)=>string):LabKind[]{
  const normalize=(text:string)=>text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const tokens=normalize(query).trim().split(/\s+/).filter(Boolean);
  return LAB_KINDS.filter(kind=>{
    const model=LAB_MODELS[kind];
    if(area!=='all'&&model.area!==area)return false;
    const haystack=normalize([kind.replace(/_/g,' '),translate(model.title),translate(model.description),translate('labs.areas.'+model.area)].join(' '));
    return tokens.every(token=>haystack.includes(token));
  });
}
