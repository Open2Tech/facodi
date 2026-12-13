import {useId,useState} from 'react';
import {useTranslation} from 'react-i18next';
import {LAB_MODELS,sequenceLabKinds,type LabKind} from '@/entities/sequence/labCatalog';
import {LabSimulator} from './LabSimulator';
import { NativeSelect } from '@/components/ui/native-select';

export function SequenceLabs({metadata,userId}:{metadata:unknown;userId?:string}) {
  const {t}=useTranslation();
  const id=useId();
  const kinds=sequenceLabKinds(metadata);
  const [requested,setRequested]=useState<LabKind|null>(null);
  const selected=requested && kinds.includes(requested)?requested:kinds[0];
  if (!selected) return null;
  return <section className="my-6 min-w-0 border-t border-input pt-5" aria-labelledby={id+'-title'}>
    <h2 id={id+'-title'} className="text-xl font-semibold tracking-tight">{t('labs.sequenceTitle')}</h2>
    <p className="mt-2 text-sm text-muted-foreground">{t('labs.sequenceDescription')}</p>
    {kinds.length > 1 && <><label className="mb-1 mt-4 block text-sm font-medium" htmlFor={id+'-model'}>{t('labs.choose')}</label>
    <NativeSelect id={id+'-model'} value={selected} onChange={event=>{const next=kinds.find(kind=>kind===event.target.value);if(next)setRequested(next);}}>
      {kinds.map(kind=><option key={kind} value={kind}>{t(LAB_MODELS[kind].title)}</option>)}
    </NativeSelect></>}
    <LabSimulator key={selected} kind={selected} userId={userId}/>
  </section>;
}
