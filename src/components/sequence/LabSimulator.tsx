import { SequenceSimulator } from './SequenceSimulator';
import { ScienceSimulator } from './ScienceSimulator';
import { CalculusSimulator } from './CalculusSimulator';
import { AppliedSimulator } from './AppliedSimulator';
import { ComputingSimulator } from './ComputingSimulator';
import { LabChallenges } from './LabChallenges';
import type { LabKind } from '@/entities/sequence/labCatalog';

/** Reuse the same allowlisted components as curricular sequences. */
export function LabSimulator({ kind, userId }: { kind: LabKind; userId?:string }) {
  const value = {version: 1, kind};
  return <>
    <SequenceSimulator key={'math-'+kind} value={value}/>
    <ScienceSimulator key={'science-'+kind} value={value}/>
    <CalculusSimulator key={'calculus-'+kind} value={value}/>
    <AppliedSimulator key={'applied-'+kind} value={value}/>
    <ComputingSimulator key={'computing-'+kind} value={value}/>
    <LabChallenges key={'challenges-'+kind+'-'+(userId??'guest')} kind={kind} userId={userId}/>
  </>;
}
