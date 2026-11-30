import {beforeEach,describe,expect,it} from 'vitest';
import {fireEvent,screen} from '@testing-library/react';
import {renderWithProviders} from '@/shared/test/renderWithProviders';
import i18n from '@/i18n/config';
import {SequenceLabs} from './SequenceLabs';

beforeEach(async()=>{await i18n.changeLanguage('pt');});
const model=(kind:string)=>({version:1,kind});

describe('SequenceLabs',()=>{
  it('renders no controls for invalid metadata',()=>{
    renderWithProviders(<SequenceLabs metadata={{simulators_v1:[model('constructor')]}}/>);
    expect(screen.queryByRole('slider')).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  });
  it('keeps single model display compatible',()=>{
    renderWithProviders(<SequenceLabs metadata={{simulator_v1:model('first_law')}}/>);
    expect(screen.getByRole('slider',{name:'Calor recebido Q (J)'})).toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(screen.getByRole('region',{name:i18n.t('labs.sequenceTitle')})).toBeInTheDocument();
    expect(screen.getByRole('region',{name:i18n.t('appliedSimulator.firstLaw')})).toBeInTheDocument();
  });
  it('selects one model at a time and preserves the existing model as default',()=>{
    renderWithProviders(<SequenceLabs metadata={{simulator_v1:model('first_law'),simulators_v1:[model('first_law'),model('ideal_gas')]}}/>);
    const select=screen.getByRole('combobox');
    expect(select).toHaveValue('first_law');
    expect(screen.getAllByRole('option')).toHaveLength(2);
    fireEvent.change(select,{target:{value:'ideal_gas'}});
    expect(screen.getByRole('slider',{name:'Volume (L)'})).toBeInTheDocument();
    expect(screen.queryByRole('slider',{name:'Calor recebido Q (J)'})).not.toBeInTheDocument();
  });
});
