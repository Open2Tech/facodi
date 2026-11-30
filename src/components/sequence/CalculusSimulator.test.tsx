import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import i18n from '@/i18n/config';
import { CalculusSimulator } from './CalculusSimulator';

beforeEach(async () => { await i18n.changeLanguage('pt'); });

describe('CalculusSimulator', () => {
  it('updates Euler step and endpoint approximation', () => {
    renderWithProviders(<CalculusSimulator value={{version:1,kind:'euler'}}/>);
    fireEvent.change(screen.getByRole('slider',{name:'Número de subdivisões'}),{target:{value:'2'}});
    expect(screen.getByText('h = 1')).toBeInTheDocument();
    expect(screen.getByText('Aproximação: 0')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('slider',{name:'Número de subdivisões'}),{target:{value:'4'}});
    const formatted=new Intl.NumberFormat(i18n.resolvedLanguage,{maximumFractionDigits:5}).format(1/16);
    expect(screen.getByText('Aproximação: '+formatted)).toBeInTheDocument();
  });
  it('changes rectangle sampling at n=1', () => {
    renderWithProviders(<CalculusSimulator value={{version:1,kind:'riemann'}}/>);
    fireEvent.change(screen.getByRole('slider',{name:'Número de subdivisões'}),{target:{value:'1'}});
    expect(screen.getByText('Aproximação: 2')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('combobox',{name:'Método de amostragem'}),{target:{value:'right'}});
    expect(screen.getByText('Aproximação: 8')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('combobox',{name:'Método de amostragem'}),{target:{value:'left'}});
    expect(screen.getByText('Aproximação: 0')).toBeInTheDocument();
  });
  it('updates the secant slope and approaches the tangent', () => {
    renderWithProviders(<CalculusSimulator value={{version:1,kind:'derivative'}}/>);
    const fmt=new Intl.NumberFormat(i18n.resolvedLanguage,{maximumFractionDigits:3});
    expect(screen.getByText('Aproximação: '+fmt.format(2.5))).toBeInTheDocument();
    fireEvent.change(screen.getByRole('slider',{name:'Passo h'}),{target:{value:'0.05'}});
    expect(screen.getByText('Aproximação: '+fmt.format(2.05))).toBeInTheDocument();
    expect(screen.getByText('Valor exato: 2')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('slider',{name:'Ponto x₀'}),{target:{value:'0'}});
    expect(screen.getByText('Valor exato: 0')).toBeInTheDocument();
  });
  it('ignores unsupported models', () => {
    renderWithProviders(<CalculusSimulator value={{version:1,kind:'quadratic'}}/>);
    expect(screen.queryByRole('slider')).not.toBeInTheDocument();
  });
});
