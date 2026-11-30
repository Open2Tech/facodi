import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { LabPanel } from './LabPanel';

describe('LabPanel', () => {
  it('retains explicit heading IDs used by existing visualizations', () => {
    renderWithProviders(<LabPanel title="Experiment" titleId="chart-title"><svg role="img" aria-labelledby="chart-title" /></LabPanel>);
    expect(screen.getByRole('region', { name: 'Experiment' })).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Experiment' })).toHaveAttribute('id', 'chart-title');
    expect(screen.getByRole('img', { name: 'Experiment' })).toBeInTheDocument();
  });
  it('creates accessible headings for simulations and challenges without explicit IDs', () => {
    renderWithProviders(<><LabPanel title="Simulation"><p>Controls</p></LabPanel><LabPanel title="Practice" kind="challenge"><p>Questions</p></LabPanel></>);
    expect(screen.getByRole('region', { name: 'Simulation' })).toBeVisible();
    expect(screen.getByRole('region', { name: 'Practice' })).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Simulation' }).id).not.toBe(screen.getByRole('heading', { name: 'Practice' }).id);
  });
});
