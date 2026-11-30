import {beforeEach,describe,expect,it} from 'vitest';
import {fireEvent,screen} from '@testing-library/react';
import {renderWithProviders} from '@/shared/test/renderWithProviders';
import i18n from '@/i18n/config';
import {AppliedSimulator} from './AppliedSimulator';

beforeEach(async()=>{await i18n.changeLanguage('pt');});
describe('AppliedSimulator',()=>{
  it('handles a conditioning event of probability zero',()=>{
    renderWithProviders(<AppliedSimulator value={{version:1,kind:'bayes'}}/>);
    fireEvent.change(screen.getByRole('slider',{name:'P(B | A)'}),{target:{value:'0'}});
    fireEvent.change(screen.getByRole('slider',{name:'P(B | Aᶜ)'}),{target:{value:'0'}});
    expect(screen.getByText('Indefinida')).toBeInTheDocument();
  });
  it('updates circuit current and power when voltage changes',()=>{
    renderWithProviders(<AppliedSimulator value={{version:1,kind:'series_circuit'}}/>);
    fireEvent.change(screen.getByRole('slider',{name:'Tensão da fonte (V)'}),{target:{value:'0'}});
    expect(screen.getAllByText('I = 0 A').length).toBeGreaterThan(0);
    expect(screen.getByText('P = 0 W')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('slider',{name:'Tensão da fonte (V)'}),{target:{value:'6'}});
    expect(screen.getByText('V₁ + V₂ = 2 + 4 = 6 V')).toBeInTheDocument();
  });
  it('does not render for unsupported models',()=>{
    renderWithProviders(<AppliedSimulator value={{version:1,kind:'euler'}}/>);
    expect(screen.queryByRole('slider')).not.toBeInTheDocument();
  });
});

describe('FirstLaw',()=>{
  it('updates signed energy transfers, including work done on the system',()=>{
    renderWithProviders(<AppliedSimulator value={{version:1,kind:'first_law'}}/>);
    expect(screen.getByText('ΔU = +200 J')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('slider',{name:'Calor recebido Q (J)'}),{target:{value:'0'}});
    fireEvent.change(screen.getByRole('slider',{name:'Trabalho realizado W (J)'}),{target:{value:'-200'}});
    expect(screen.getByText('ΔU = +200 J')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('slider',{name:'Calor recebido Q (J)'}),{target:{value:'-200'}});
    expect(screen.getByText('ΔU = 0 J')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('slider',{name:'Trabalho realizado W (J)'}),{target:{value:'100'}});
    expect(screen.getByText('ΔU = '+new Intl.NumberFormat(i18n.resolvedLanguage,{signDisplay:'exceptZero'}).format(-300)+' J')).toBeInTheDocument();
  });
});

describe('DescriptiveStatistics',()=>{
  it('shows how an extreme observation changes mean but not median and supports reset',()=>{
    renderWithProviders(<AppliedSimulator value={{version:1,kind:'descriptive_stats'}}/>);
    fireEvent.change(screen.getByRole('slider',{name:'Observação 5'}),{target:{value:'100'}});
    expect(screen.getByText('Média',{selector:'dt'}).nextElementSibling).toHaveTextContent(/^40$/);
    expect(screen.getByText('Mediana',{selector:'dt'}).nextElementSibling).toHaveTextContent(/^30$/);
    fireEvent.click(screen.getByRole('button',{name:'Repor observações'}));
    expect(screen.getByText('Média',{selector:'dt'}).nextElementSibling).toHaveTextContent(/^30$/);
  });
});

describe('IdealGas',()=>{
  it('reduces pressure as volume increases at constant temperature and amount',()=>{
    renderWithProviders(<AppliedSimulator value={{version:1,kind:'ideal_gas'}}/>);
    const fmt=new Intl.NumberFormat(i18n.resolvedLanguage,{maximumFractionDigits:2});
    expect(screen.getByText(fmt.format(124.71693927)+' kPa',{selector:'dd'})).toBeInTheDocument();
    fireEvent.change(screen.getByRole('slider',{name:'Volume (L)'}),{target:{value:'40'}});
    expect(screen.getByText(fmt.format(62.358469635)+' kPa',{selector:'dd'})).toBeInTheDocument();
  });
});

describe('MarketEquilibrium',()=>{
  it('shows shortages, equilibrium and surpluses when price changes',()=>{
    renderWithProviders(<AppliedSimulator value={{version:1,kind:'market_equilibrium'}}/>);
    const price=screen.getByRole('slider',{name:'Preço praticado (P)'});
    expect(screen.getByText('Equilíbrio',{selector:'dd'})).toBeInTheDocument();
    fireEvent.change(price,{target:{value:'40'}});
    expect(screen.getByText('Excesso de procura: 40',{selector:'dd'})).toBeInTheDocument();
    fireEvent.change(price,{target:{value:'80'}});
    expect(screen.getByText('Excesso de oferta: 40',{selector:'dd'})).toBeInTheDocument();
  });
});

describe('BreakEven',()=>{
  it('shows break-even, operating profit and no break-even for zero contribution',()=>{
    renderWithProviders(<AppliedSimulator value={{version:1,kind:'break_even'}}/>);
    const value=(label:string)=>screen.getByText(label,{selector:'dt'}).nextElementSibling;
    expect(value('Quantidade de equilíbrio teórica')).toHaveTextContent(/^60$/);
    const money=new Intl.NumberFormat(i18n.resolvedLanguage,{style:'currency',currency:'EUR',maximumFractionDigits:0});
    expect(value('Resultado operacional')?.textContent).toBe(money.format(200));
    fireEvent.change(screen.getByRole('slider',{name:'Volume de vendas (unidades)'}),{target:{value:'60'}});
    expect(value('Resultado operacional')?.textContent).toBe(money.format(0));
    fireEvent.change(screen.getByRole('slider',{name:'Preço unitário (€)'}),{target:{value:'10'}});
    expect(value('Quantidade de equilíbrio teórica')).toHaveTextContent('Sem equilíbrio: margem unitária não positiva');
  });
});
