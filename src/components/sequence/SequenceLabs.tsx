import {useId,useState} from 'react';
import {useTranslation} from 'react-i18next';
import {LAB_MODELS,sequenceLabKinds,type LabKind} from '@/entities/sequence/labCatalog';
import {LabSimulator} from './LabSimulator';

export function SequenceLabs({metadata,userId}:{metadata:unknown;userId?:string}) {
  const {t}=useTranslation();
  const id=useId();
  const kinds=sequenceLabKinds(metadata);
  const [requested,setRequested]=useState<LabKind|null>(null);
  const selected=requested && kinds.includes(requested)?requested:kinds[0];
  if (!selected) return null;
  if (kinds.length===1) return <LabSimulator key={selected} kind={selected} userId={userId}/>;
  return <section className="my-6 min-w-0 border-t border-input pt-5" aria-labelledby={id+'-title'}>
    <h2 id={id+'-title'} className="text-xl font-semibold tracking-tight">{t('labs.sequenceTitle')}</h2>
    <p className="mt-2 text-sm text-muted-foreground">{t('labs.sequenceDescription')}</p>
    <label className="mt-4 block text-sm font-medium" htmlFor={id+'-model'}>{t('labs.choose')}</label>
    <select id={id+'-model'} value={selected} onChange={event=>{const next=kinds.find(kind=>kind===event.target.value);if(next)setRequested(next);}}
      className="mt-1 min-h-12 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      {kinds.map(kind=><option key={kind} value={kind}>{t(LAB_MODELS[kind].title)}</option>)}
    </select>
    <LabSimulator key={selected} kind={selected} userId={userId}/>
  </section>;
}
