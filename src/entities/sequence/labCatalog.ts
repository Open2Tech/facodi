import type { SimulatorKind } from './simulator';
import type { ScienceSimulatorKind } from './scienceSimulator';
import type { CalculusSimulatorKind } from './calculusSimulator';
import type { AppliedSimulatorKind } from './appliedSimulator';

export type LabKind = SimulatorKind | ScienceSimulatorKind | CalculusSimulatorKind | AppliedSimulatorKind;
export const LAB_AREAS = ['math', 'physics', 'statistics', 'biology'] as const;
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
  series_circuit: { area: 'physics', title: 'appliedSimulator.circuit', description: 'appliedSimulator.circuitHelp' },
  binomial: { area: 'statistics', title: 'scienceSimulator.binomial', description: 'scienceSimulator.binomialHelp' },
  bayes: { area: 'statistics', title: 'appliedSimulator.bayes', description: 'appliedSimulator.bayesHelp' },
  mendelian: { area: 'biology', title: 'scienceSimulator.mendelian', description: 'scienceSimulator.mendelianHelp' },
  population: { area: 'biology', title: 'sequences.simPopulation', description: 'sequences.simPopulationHelp' },
};
export const LAB_KINDS = Object.keys(LAB_MODELS) as LabKind[];
export function isLabKind(value: string | null): value is LabKind {
  return value !== null && Object.prototype.hasOwnProperty.call(LAB_MODELS, value);
}
