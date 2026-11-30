import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import i18n from '@/i18n/config';
import { ScienceSimulator } from './ScienceSimulator';

beforeEach(async () => { await i18n.changeLanguage('pt'); });

describe('ScienceSimulator', () => {
  it('changes the distribution and handles deterministic endpoints', () => {
    renderWithProviders(<ScienceSimulator value={{version:1,kind:'binomial'}}/>);
    const n = screen.getByRole('slider',{name:'Número de ensaios (n)'});
    const p = screen.getByRole('slider',{name:'Probabilidade de sucesso (p)'});
    fireEvent.change(n,{target:{value:'4'}});
    expect(screen.getByText('E[X] = 2')).toBeInTheDocument();
    fireEvent.change(p,{target:{value:'1'}});
    expect(screen.getByText('E[X] = 4')).toBeInTheDocument();
    expect(screen.getByText('Var(X) = 0')).toBeInTheDocument();
  });
  it('changes parent genotypes and renders the resulting Punnett square', () => {
    renderWithProviders(<ScienceSimulator value={{version:1,kind:'mendelian'}}/>);
    fireEvent.change(screen.getByRole('combobox',{name:'Genótipo 1'}),{target:{value:'AA'}});
    fireEvent.change(screen.getByRole('combobox',{name:'Genótipo 2'}),{target:{value:'aa'}});
    const table = screen.getByRole('table',{name:'Quadro de Punnett'});
    expect(within(table).getAllByRole('cell',{name:'Aa'})).toHaveLength(4);
  });
  it('ignores other simulator kinds', () => {
    renderWithProviders(<ScienceSimulator value={{version:1,kind:'vector_sum'}}/>);
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  });
});

describe('motion simulations', () => {
  it('changes acceleration and the selected time', () => {
    renderWithProviders(<ScienceSimulator value={{version:1,kind:'kinematics'}}/>);
    fireEvent.change(screen.getByRole('slider',{name:'Aceleração (m/s²)'}),{target:{value:'0'}});
    fireEvent.change(screen.getByRole('slider',{name:'Instante (s)'}),{target:{value:'4'}});
    expect(screen.getByText('Posição: 8 m')).toBeInTheDocument();
    expect(screen.getByText('Velocidade: 2 m/s')).toBeInTheDocument();
  });
  it('updates harmonic period and position', () => {
    renderWithProviders(<ScienceSimulator value={{version:1,kind:'harmonic'}}/>);
    expect(screen.getByText('Período: 2 s')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('slider',{name:'Frequência (Hz)'}),{target:{value:'1'}});
    expect(screen.getByText('Período: 1 s')).toBeInTheDocument();
    expect(screen.getByText('Posição: 2 m')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('slider',{name:'Instante (s)'}),{target:{value:'0.5'}});
    expect(screen.getByText('Posição: -2 m')).toBeInTheDocument();
  });
});
