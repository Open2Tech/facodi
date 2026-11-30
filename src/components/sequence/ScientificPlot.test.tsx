import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import i18n from '@/i18n/config';
import { ScientificPlot } from './ScientificPlot';

const plot = {
  version: 1, kind: 'line_plot', title: 'Funções', xLabel: 'x', yLabel: 'f(x)', caption: 'Valores calculados',
  series: [
    { label: 'Curva A', points: [[-2, 4], [-1, 1], [0, 0]] },
    { label: 'Curva B', points: [[1, 0.123456789], [3, 9]] },
  ],
};

beforeEach(async () => { await i18n.changeLanguage('pt'); });

describe('ScientificPlot', () => {
  it('navigates exact samples and resets the point when changing curves', () => {
    renderWithProviders(<ScientificPlot value={plot}/>);
    const range = screen.getByRole('slider', { name: 'Ponto da curva' });
    expect(range).toHaveAttribute('aria-valuetext', 'x: -2; f(x): 4');
    fireEvent.change(range, { target: { value: '2' } });
    expect(range).toHaveAttribute('aria-valuetext', 'x: 0; f(x): 0');
    fireEvent.change(screen.getByRole('combobox', { name: 'Curva' }), { target: { value: '1' } });
    expect(range).toHaveAttribute('max', '1');
    expect(range).toHaveAttribute('aria-valuetext', 'x: 1; f(x): 0.123456789');
    fireEvent.change(range, { target: { value: '1' } });
    expect(range).toHaveAttribute('aria-valuetext', 'x: 3; f(x): 9');
    expect(screen.getAllByRole('table', { hidden: true })).toHaveLength(2);
  });
  it('avoids unnecessary curve selection for a single series', () => {
    renderWithProviders(<ScientificPlot value={{ ...plot, series: [plot.series[0]] }}/>);
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(screen.getByRole('slider')).toHaveAttribute('max', '2');
  });
  it('does not render controls for invalid numerical data', () => {
    renderWithProviders(<ScientificPlot value={{ ...plot, series: [] }}/>);
    expect(screen.queryByRole('slider')).not.toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });
});
