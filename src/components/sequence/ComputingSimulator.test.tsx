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
