import { beforeEach,describe,expect,it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import i18n from '@/i18n/config';
import { UnitStudyNavigation } from './UnitStudyNavigation';

const empty={hasPath:false,labCount:0,videoCount:0,moduleCount:0,readingCount:0,playlistCount:0,outcomeCount:0,hasNotes:false};
beforeEach(async()=>{await i18n.changeLanguage('pt');});
describe('UnitStudyNavigation',()=>{
  it('does not advertise unavailable sections',()=>{
    renderWithProviders(<UnitStudyNavigation {...empty}/>);
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });
  it('links to the verified official syllabus only when present',()=>{
    renderWithProviders(<UnitStudyNavigation {...empty} hasOfficialFuc/>,{route:'/courses/c/units/u?v=video'});
    expect(screen.getByRole('link',{name:'Ficha curricular'})).toHaveAttribute('href','/courses/c/units/u?v=video#official-fuc');
  });
  it('links to the unit description without suggesting an official syllabus',()=>{
    renderWithProviders(<UnitStudyNavigation {...empty} hasDescription/>,{route:'/courses/c/units/u?v=video#unit-description'});
    expect(screen.getByRole('link',{name:'Descrição da disciplina'})).toHaveAttribute('href','/courses/c/units/u?v=video#unit-description');
    expect(screen.getByRole('link',{name:'Descrição da disciplina'})).toHaveAttribute('aria-current','location');
    expect(screen.queryByRole('link',{name:'Ficha curricular'})).not.toBeInTheDocument();
  });
  it('links to available sections while preserving the current study context',()=>{
    renderWithProviders(<UnitStudyNavigation {...empty} hasPath sequenceCount={2} labCount={1} videoCount={8} hasNotes/>,{route:'/courses/c/units/u?v=video'});
    expect(screen.getByRole('link',{name:'Sequências 2'})).toHaveAttribute('href','/courses/c/units/u?v=video#unit-study-path');
    expect(screen.getByRole('link',{name:'Laboratórios 1'})).toHaveAttribute('href','/courses/c/units/u?v=video#unit-labs');
    expect(screen.getByRole('link',{name:'Vídeos 8'})).toBeInTheDocument();
    expect(screen.getByRole('link',{name:'Caderno'})).toBeInTheDocument();
    expect(screen.queryByRole('link',{name:/Leituras/})).not.toBeInTheDocument();
    expect(screen.queryByRole('link',{name:'Descrição da disciplina'})).not.toBeInTheDocument();
    expect(screen.queryByRole('link',{name:'Ficha curricular'})).not.toBeInTheDocument();
    expect(screen.getByRole('navigation',{name:i18n.t('unitNavigation.title')})).toBeVisible();
  });
});
