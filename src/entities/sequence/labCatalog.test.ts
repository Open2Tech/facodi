import {describe,expect,it} from 'vitest';
import {LAB_AREAS, LAB_KINDS, LAB_MODELS, isLabKind, unitLabGroups, sequenceLabKinds, filterLabKinds} from './labCatalog';
import {parseSimulator} from './simulator';
import {parseScienceSimulator} from './scienceSimulator';
import {parseCalculusSimulator} from './calculusSimulator';
import {parseAppliedSimulator} from './appliedSimulator';
import {parseComputingSimulator} from './computingSimulator';
import pt from '@/i18n/locales/pt.json';
import en from '@/i18n/locales/en.json';
import es from '@/i18n/locales/es.json';
import fr from '@/i18n/locales/fr.json';

describe('lab catalogue',()=>{
  it('resolves exactly one existing renderer per model',()=>{
    for(const kind of LAB_KINDS){
      const model={version:1,kind};
      expect([parseSimulator,parseScienceSimulator,parseCalculusSimulator,parseAppliedSimulator,parseComputingSimulator].map(parse=>parse(model)).filter(Boolean)).toEqual([kind]);
      expect(LAB_AREAS).toContain(LAB_MODELS[kind].area);
    }
    expect(LAB_KINDS).toHaveLength(21);
    for(const invalid of [null,'eval','__proto__','constructor','toString']) expect(isLabKind(invalid)).toBe(false);
  });
  it('has localized model titles and descriptions',()=>{
    for(const locale of [pt,en,es,fr]){
      const lookup=(key:string)=>key.split('.').reduce<unknown>((value,part)=>value && typeof value==='object'?(value as Record<string,unknown>)[part]:undefined,locale);
      for(const area of LAB_AREAS) expect(typeof lookup('labs.areas.'+area)).toBe('string');
      for(const kind of LAB_KINDS){
        expect(typeof lookup(LAB_MODELS[kind].title)).toBe('string');
        expect(typeof lookup(LAB_MODELS[kind].description)).toBe('string');
      }
    }
  });
});

describe('curricular laboratory groups', () => {
  it('deduplicates models and preserves actual source sequences, excluding invalid or unrelated assets', () => {
    const sequence = (slug: string, itemCount = 3) => ({slug,title:slug,itemCount});
    const asset = (slug: string, kind: string, version = 1) => ({slug,metadata:{simulator_v1:{kind,version}}});
    expect(unitLabGroups(
      [sequence('a'),sequence('b'),sequence('a'),sequence('empty',0),sequence('unknown'),sequence('legacy'),sequence('unlinked')],
      [asset('a','derivative'),asset('b','derivative'),asset('empty','riemann'),asset('unknown','constructor'),asset('legacy','bayes',2),asset('other','bayes')]
    )).toEqual([{kind:'derivative',sequences:[{slug:'a',title:'a'},{slug:'b',title:'b'}]}]);
    expect(unitLabGroups([sequence('a')],[])).toEqual([]);
  });
});

describe('sequence laboratory metadata',()=>{
  const model=(kind:string,version=1)=>({kind,version});
  it('preserves legacy model, orders extras, deduplicates and rejects invalid entries',()=>{
    expect(sequenceLabKinds({simulator_v1:model('first_law'),simulators_v1:[model('ideal_gas'),model('first_law'),model('constructor'),model('bayes',2),null,[],model('derivative')]})).toEqual(['first_law','ideal_gas','derivative']);
    expect(sequenceLabKinds({simulators_v1:[model('bayes')]})).toEqual(['bayes']);
    expect(sequenceLabKinds({simulator_v1:model('binomial'),simulators_v1:'invalid'})).toEqual(['binomial']);
    expect(sequenceLabKinds({simulators_v1:[...Array(8).fill(null),model('bayes')]})).toEqual([]);
    expect(sequenceLabKinds(null)).toEqual([]);
  });
  it('recommends every valid model once in the linked curricular unit',()=>{
    const sequence={slug:'s',title:'Sequence',itemCount:2};
    const asset={slug:'s',metadata:{simulator_v1:model('first_law'),simulators_v1:[model('ideal_gas'),model('first_law')]}};
    expect(unitLabGroups([sequence],[asset])).toEqual([{kind:'first_law',sequences:[{slug:'s',title:'Sequence'}]},{kind:'ideal_gas',sequences:[{slug:'s',title:'Sequence'}]}]);
  });
});

describe('laboratory discovery',()=>{
  const translate=(key:string)=>key==='appliedSimulator.breakEven'?'Ponto de equilíbrio':key==='labs.areas.management'?'Contabilidade e gestão':key==='appliedSimulator.breakEvenHelp'?'Custos fixos e variáveis':key;
  it('matches accents, mixed-case tokens, descriptions and translated areas',()=>{
    expect(filterLabKinds(' PONTO EQUILIBRIO ','all',translate)).toEqual(['break_even']);
    expect(filterLabKinds('custos variaveis','management',translate)).toEqual(['break_even']);
    expect(filterLabKinds('gestao','all',translate)).toEqual(['break_even']);
    expect(filterLabKinds('break even','management',translate)).toEqual(['break_even']);
    expect(filterLabKinds('ponto','physics',translate)).toEqual([]);
    expect(filterLabKinds('not-a-model','all',translate)).toEqual([]);
    expect(filterLabKinds('   ','all',translate)).toEqual(LAB_KINDS);
    expect(filterLabKinds('','computing',translate)).toEqual(['search_algorithms','sort_comparison','bubble_sort']);
  });
});
