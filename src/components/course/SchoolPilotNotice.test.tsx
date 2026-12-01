import { beforeEach, describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import i18n from '@/i18n/config';
import { SchoolPilotNotice } from './SchoolPilotNotice';

const school = { slug:'ensino-secundario-portugal',school:'FACODI Escola',metadata:{ school_release_scope:'original_school_math_pilot' }};
beforeEach(async()=>{ await i18n.changeLanguage('pt'); });
describe('SchoolPilotNotice',()=>{
  it('identifies the limited initial release without claiming full curriculum availability',()=>{
    renderWithProviders(<SchoolPilotNotice course={school}/>);
    expect(screen.getByText('Acesso inicial — Matemática')).toBeInTheDocument();
    expect(screen.getByText(/não corresponde à totalidade do currículo/i)).toBeInTheDocument();
  });
  it('does not label unrelated or later full releases as a pilot',()=>{
    renderWithProviders(<><SchoolPilotNotice course={{...school,slug:'unrelated'}}/><SchoolPilotNotice course={{...school,metadata:{}}}/></>);
    expect(screen.queryByText('Acesso inicial — Matemática')).not.toBeInTheDocument();
  });
});
