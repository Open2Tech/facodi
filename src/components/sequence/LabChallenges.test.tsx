import {beforeEach,describe,expect,it} from 'vitest';
import {fireEvent,screen,within} from '@testing-library/react';
import {renderWithProviders} from '@/shared/test/renderWithProviders';
import i18n from '@/i18n/config';
import {LabChallenges} from './LabChallenges';

beforeEach(async()=>{await i18n.changeLanguage('en');});
describe('LabChallenges',()=>{
  it('checks answers, offers hints, permits retry and resets',()=>{
    renderWithProviders(<LabChallenges kind="search_algorithms"/>);
    const question=screen.getAllByRole('group')[0];
    const check=within(question).getByRole('button',{name:'Check answer'});
    expect(check).toBeDisabled();
    fireEvent.click(within(question).getByRole('radio',{name:'8'}));
    fireEvent.click(check);
    expect(within(question).getByRole('status')).toHaveTextContent('Try again.');
    fireEvent.click(within(question).getByRole('radio',{name:'4'}));
    fireEvent.click(check);
    expect(within(question).getByRole('status')).toHaveTextContent('Correct!');
    expect(screen.getByText('1 of 2 challenges correct')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:'Reset challenges'}));
    expect(screen.getByText('0 of 2 challenges correct')).toBeInTheDocument();
    expect(check).toBeDisabled();
  });
  it('renders a scientific challenge for mathematics',()=>{
    renderWithProviders(<LabChallenges kind="quadratic"/>);
    expect(screen.getByText('0 of 1 challenges correct')).toBeInTheDocument();
    expect(screen.getAllByRole('radio')).toHaveLength(3);
  });
});
