import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import i18n from '@/i18n/config';
import { SequenceSimulator } from './SequenceSimulator';

beforeEach(async () => { await i18n.changeLanguage('pt'); });

describe('SequenceSimulator', () => {
  it('changes quadratic parameters and handles a constant function', () => {
    renderWithProviders(<SequenceSimulator value={{version:1,kind:'quadratic'}}/>);
    expect(screen.getByText('Vértice: (0, 0)')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('slider',{name:'h'}),{target:{value:'2'}});
    expect(screen.getByText('Vértice: (2, 0)')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('slider',{name:'a'}),{target:{value:'0'}});
    expect(screen.getByText('Função constante: não existe um vértice único.')).toBeInTheDocument();
  });
  it('updates vector components and resultant', () => {
    renderWithProviders(<SequenceSimulator value={{version:1,kind:'vector_sum'}}/>);
    expect(screen.getByText('u + v = (3, 3)')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('slider',{name:'uₓ'}),{target:{value:'-1'}});
    expect(screen.getByText('u + v = (0, 3)')).toBeInTheDocument();
    expect(screen.getByText('‖u + v‖ ≈ 3')).toBeInTheDocument();
  });
  it('renders nothing for unsupported metadata', () => {
    renderWithProviders(<SequenceSimulator value={{version:1,kind:'unknown'}}/>);
    expect(screen.queryByRole('slider')).not.toBeInTheDocument();
  });
});

describe('population and linear simulation controls', () => {
  it('renders constant population when the rate is zero', () => {
    renderWithProviders(<SequenceSimulator value={{version:1,kind:'population'}}/>);
    fireEvent.change(screen.getByRole('slider',{name:'Taxa de crescimento (r)'}),{target:{value:'0'}});
    expect(screen.getByText('Exponencial em t=20: 50')).toBeInTheDocument();
    expect(screen.getByText('Logístico em t=20: 50')).toBeInTheDocument();
  });
  it('shows orientation reversal and singularity from matrix entries', () => {
    renderWithProviders(<SequenceSimulator value={{version:1,kind:'linear_transform'}}/>);
    expect(screen.getByText('det(A) = 1')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('slider',{name:'a₁₁'}),{target:{value:'-1'}});
    expect(screen.getByText('det(A) = -1')).toBeInTheDocument();
    expect(screen.getByText('A orientação é invertida.')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('slider',{name:'a₁₁'}),{target:{value:'0'}});
    expect(screen.getByText('Transformação singular: a área colapsa.')).toBeInTheDocument();
  });
});
