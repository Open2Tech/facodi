import {beforeEach,describe,expect,it} from 'vitest';
import {fireEvent,screen} from '@testing-library/react';
import {renderWithProviders} from '@/shared/test/renderWithProviders';
import i18n from '@/i18n/config';
import {ComputingSimulator} from './ComputingSimulator';

beforeEach(async()=>{await i18n.changeLanguage('en');});
describe('ComputingSimulator',()=>{
  it('shows comparisons, swaps and the final sorted array with keyboard-accessible controls',()=>{
    renderWithProviders(<ComputingSimulator value={{version:1,kind:'bubble_sort'}}/>);
    fireEvent.click(screen.getByRole('button',{name:'Next step'}));
    expect(screen.getByTestId('sort-comparisons')).toHaveTextContent('1');
    expect(screen.getByTestId('sort-swaps')).toHaveTextContent('1');
    const slider=screen.getByRole('slider',{name:'Step'});
    fireEvent.change(slider,{target:{value:slider.getAttribute('max')}});
    expect(screen.getByText('[1, 2, 3, 5, 6, 8]',{exact:true})).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Sorted');
    fireEvent.change(screen.getByRole('combobox',{name:'Input dataset'}),{target:{value:'reversed'}});
    expect(slider).toHaveValue('0');
    expect(screen.getByText('[6, 5, 4, 3, 2, 1]',{exact:true})).toBeInTheDocument();
  });
});

describe('SearchAlgorithms',()=>{
  it('compares probe counts for the same sorted input and resets when the target changes',()=>{
    renderWithProviders(<ComputingSimulator value={{version:1,kind:'search_algorithms'}}/>);
    const step=screen.getByRole('slider',{name:'Step'});
    fireEvent.change(step,{target:{value:step.getAttribute('max')}});
    expect(screen.getByTestId('linear-comparisons')).toHaveTextContent('8');
    expect(screen.getByTestId('binary-comparisons')).toHaveTextContent('4');
    expect(screen.getAllByText('Found at index 7')).toHaveLength(2);
    fireEvent.change(screen.getByRole('slider',{name:'Search target'}),{target:{value:'9'}});
    expect(step).toHaveValue('0');
    fireEvent.change(step,{target:{value:step.getAttribute('max')}});
    expect(screen.getAllByText('Not found')).toHaveLength(2);
  });
});

describe('SortComparison',()=>{
  it('compares both algorithms on the same input and resets when changing the dataset',()=>{
    renderWithProviders(<ComputingSimulator value={{version:1,kind:'sort_comparison'}}/>);
    const step=screen.getByRole('slider',{name:'Step'});
    fireEvent.change(step,{target:{value:step.getAttribute('max')}});
    expect(screen.getByTestId('bubble-comparisons')).toHaveTextContent('9');
    expect(screen.getByTestId('insertion-comparisons')).toHaveTextContent('5');
    expect(screen.getByTestId('bubble-swaps')).toHaveTextContent('1');
    expect(screen.getByTestId('insertion-swaps')).toHaveTextContent('1');
    expect(screen.getAllByText('[1, 2, 3, 4, 5, 6]',{exact:true})).toHaveLength(2);
    fireEvent.change(screen.getByRole('combobox',{name:'Input dataset'}),{target:{value:'reversed'}});
    expect(step).toHaveValue('0');
  });
});
