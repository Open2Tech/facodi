import {describe,expect,it} from 'vitest';
import {LAB_AREAS, LAB_KINDS, LAB_MODELS, isLabKind} from './labCatalog';
import {parseSimulator} from './simulator';
import {parseScienceSimulator} from './scienceSimulator';
import {parseCalculusSimulator} from './calculusSimulator';
import {parseAppliedSimulator} from './appliedSimulator';
import pt from '@/i18n/locales/pt.json';
import en from '@/i18n/locales/en.json';
import es from '@/i18n/locales/es.json';
import fr from '@/i18n/locales/fr.json';

describe('lab catalogue',()=>{
  it('resolves exactly one existing renderer per model',()=>{
    for(const kind of LAB_KINDS){
      const model={version:1,kind};
      expect([parseSimulator,parseScienceSimulator,parseCalculusSimulator,parseAppliedSimulator].map(parse=>parse(model)).filter(Boolean)).toEqual([kind]);
      expect(LAB_AREAS).toContain(LAB_MODELS[kind].area);
    }
    expect(LAB_KINDS).toHaveLength(13);
    for(const invalid of [null,'eval','__proto__','constructor','toString']) expect(isLabKind(invalid)).toBe(false);
  });
  it('has localized model titles and descriptions',()=>{
    for(const locale of [pt,en,es,fr]){
      const lookup=(key:string)=>key.split('.').reduce<unknown>((value,part)=>value && typeof value==='object'?(value as Record<string,unknown>)[part]:undefined,locale);
      for(const kind of LAB_KINDS){
        expect(typeof lookup(LAB_MODELS[kind].title)).toBe('string');
        expect(typeof lookup(LAB_MODELS[kind].description)).toBe('string');
      }
    }
  });
});
