import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import type { User } from '@supabase/supabase-js';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import { server } from '@/shared/test/mswServer';
import { supabase } from '@/shared/api/supabase/supabaseClient';
import { getEnv } from '@/shared/config/env';
import i18n from '@/i18n/config';
import { UnitOutcomeItem } from './UnitOutcomeItem';

const metadata = {
  assessment_is_optional: true,
  official_learning_outcome: false,
  assessment_reference_title: 'Referência',
  assessment_reference_url: 'https://example.org/practice',
  assessment_activity_guidance_original: 'Resolve a atividade.',
  assessment_activity_guidance: 'Resolve a atividade. Autoavaliação: Critério A. Critério B. Critério C. Exemplo de controlo.',
  facodi_formative_review_v1: {
    scope: 'original_editorial_self_review',
    teacher_validated: false,
    official_item_solution: false,
    automated_grade: false,
    criteria: ['Critério A', 'Critério B', 'Critério C'],
    worked_check: 'Exemplo de controlo.',
  },
};
const id = '79f34f55-04f9-422d-ac8b-cceeb6cba6df';
const outcome = { id, statement: 'Objetivo de estudo sugerido', position: 1, metadata };
const ownerId = '7cdd8000-7cab-4a01-8b5c-000000000011';
const otherId = '7cdd8000-7cab-4a01-8b5c-000000000012';
const version = 'a'.repeat(64);
const endpoint = `${getEnv().VITE_SUPABASE_URL}/rest/v1`;
const contextUrl = `${endpoint}/rpc/school_outcome_review_context_v1`;
const checksUrl = `${endpoint}/school_outcome_review_checks`;
const context = {
  outcome_id: id, content_fingerprint: version, criteria: ['Primeiro critério do servidor', 'Segundo critério do servidor', 'Terceiro critério do servidor'],
  guidance: 'Orientação vigente.', worked_check: 'Exemplo vigente.', reference_title: 'Fonte vigente',
  reference_url: 'https://example.org/current', reference_object_id: id, reference_relation_id: ownerId,
};
const check = { user_id: ownerId, outcome_id: id, content_fingerprint: version, criterion_index: 0 };

function learner(id: string): User {
  return { id, aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01', is_anonymous: false };
}

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>(done => { resolve = done; });
  return { promise, resolve };
}

let user: User | null;
vi.mock('@/features/auth/useAuth', () => ({ useAuth: () => ({ user, loading: false }) }));

beforeEach(async () => {
  user = null;
  await i18n.changeLanguage('pt');
});
afterEach(() => vi.restoreAllMocks());

function authenticate() {
  user = learner(ownerId);
  vi.spyOn(supabase.auth, 'getSession').mockImplementation(async () => ({
    data: { session: user ? { user, access_token: 'fixture-token', refresh_token: 'fixture-refresh', token_type: 'bearer', expires_in: 3600 } : null },
    error: null,
  }));
}

describe('UnitOutcomeItem formative review', () => {
  it('keeps the original guidance and hides the worked example in a separate disclosure', () => {
    renderWithProviders(<ul><UnitOutcomeItem outcome={outcome} index={0} /></ul>);
    expect(screen.getByText('Resolve a atividade.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Referência' })).toHaveAttribute('href', 'https://example.org/practice');
    expect(screen.queryByText(metadata.assessment_activity_guidance)).not.toBeInTheDocument();
    const summary = screen.getByText('Como rever o teu trabalho');
    expect(summary.closest('details')).not.toHaveAttribute('open');
    fireEvent.click(summary);
    expect(summary.closest('details')).toHaveAttribute('open');
    expect(screen.getByText('Ver exemplo de verificação').closest('details')).not.toHaveAttribute('open');
    fireEvent.click(screen.getByText('Ver exemplo de verificação'));
    expect(screen.getByText('Ver exemplo de verificação').closest('details')).toHaveAttribute('open');
    expect(screen.getByText('Exemplo de controlo.')).toBeInTheDocument();
  });

  it('counts checked criteria independently for each objective and allows unchecking', () => {
    renderWithProviders(<ul>
      <UnitOutcomeItem outcome={outcome} index={0} />
      <UnitOutcomeItem outcome={{ ...outcome, id: 'outcome-2' }} index={1} />
    </ul>);
    const [first, second] = screen.getAllByRole('listitem');
    fireEvent.click(within(first).getByText('Como rever o teu trabalho'));
    fireEvent.click(within(second).getByText('Como rever o teu trabalho'));
    const criterion = within(first).getByRole('checkbox', { name: 'Critério A' });
    expect(criterion).not.toBeChecked();
    fireEvent.click(criterion);
    expect(criterion).toBeChecked();
    expect(within(first).getByRole('status')).toHaveTextContent('1 de 3 critérios assinalados');
    expect(within(second).getByRole('status')).toHaveTextContent('0 de 3 critérios assinalados');
    fireEvent.click(criterion);
    expect(within(first).getByRole('status')).toHaveTextContent('0 de 3 critérios assinalados');
  });

  it('keeps legacy and malformed practice guidance visible', () => {
    renderWithProviders(<ul><UnitOutcomeItem outcome={{ ...outcome, metadata: { ...metadata, facodi_formative_review_v1: null } }} index={0} /></ul>);
    expect(screen.getByText(metadata.assessment_activity_guidance)).toBeInTheDocument();
    expect(screen.queryByText('Como rever o teu trabalho')).not.toBeInTheDocument();
  });

  it('loads only on opening, renders the server context, and waits for confirmation before showing a change', async () => {
    authenticate();
    const contextRead = vi.fn();
    const write = vi.fn();
    const pendingWrite = deferred();
    let confirmed = false;
    server.use(
      http.post(contextUrl, () => { contextRead(); return HttpResponse.json(context); }),
      http.get(checksUrl, () => HttpResponse.json(confirmed ? [check] : [])),
      http.post(checksUrl, async () => {
        write();
        await pendingWrite.promise;
        confirmed = true;
        return new HttpResponse(null, { status: 201 });
      }),
    );
    renderWithProviders(<ul><UnitOutcomeItem outcome={outcome} index={0} school /></ul>);
    const summary = screen.getByText('Como rever o teu trabalho');
    expect(summary.closest('details')).not.toHaveAttribute('open');
    expect(contextRead).not.toHaveBeenCalled();
    fireEvent.click(summary);
    const first = await screen.findByRole('checkbox', { name: context.criteria[0] });
    expect(contextRead).toHaveBeenCalledTimes(1);
    expect(screen.queryByLabelText('Critério A')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: context.reference_title })).toHaveAttribute('href', context.reference_url);
    expect(screen.getByText(context.guidance)).toBeVisible();
    fireEvent.click(screen.getByText('Ver exemplo de verificação'));
    expect(screen.getByText(context.worked_check)).toBeVisible();
    try {
      fireEvent.click(first);
      await waitFor(() => expect(first).toHaveAttribute('aria-disabled', 'true'));
      expect(first).not.toBeChecked();
      fireEvent.click(screen.getByRole('checkbox', { name: context.criteria[1] }));
      await waitFor(() => expect(write).toHaveBeenCalledTimes(1));
    } finally {
      pendingWrite.resolve();
    }
    await waitFor(() => expect(first).toBeChecked());
    expect(screen.getByText('1 de 3 critérios assinalados')).toBeVisible();
  });

  it('recovers from read and write failures without replaying a stale selection after revision or withdrawal', async () => {
    authenticate();
    let next: typeof context | null = context;
    let denyRead = true;
    const write = vi.fn();
    const denied = () => HttpResponse.json({ message: 'Denied', code: '42501' }, { status: 403 });
    server.use(
      http.post(contextUrl, () => denyRead ? denied() : HttpResponse.json(next)),
      http.get(checksUrl, () => HttpResponse.json([])),
      http.post(checksUrl, () => { write(); return denied(); }),
    );
    renderWithProviders(<ul><UnitOutcomeItem outcome={outcome} index={0} school /></ul>);
    const summary = screen.getByText('Como rever o teu trabalho');
    fireEvent.click(summary);
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar');
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    denyRead = false;
    fireEvent.click(screen.getByRole('button', { name: 'Atualizar autoavaliação' }));
    fireEvent.click(await screen.findByRole('checkbox', { name: context.criteria[0] }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível confirmar');
    expect(screen.getByRole('checkbox', { name: context.criteria[0] })).not.toBeChecked();
    next = { ...context, content_fingerprint: 'b'.repeat(64), criteria: ['Critério revisto', ...context.criteria.slice(1)] };
    fireEvent.click(screen.getByRole('button', { name: 'Atualizar autoavaliação' }));
    expect(await screen.findByRole('checkbox', { name: 'Critério revisto' })).not.toBeChecked();
    expect(write).toHaveBeenCalledTimes(1);
    fireEvent.click(summary);
    await waitFor(() => expect(screen.queryByLabelText('Critério revisto')).not.toBeInTheDocument());
    next = null;
    fireEvent.click(summary);
    expect(await screen.findByText(/já não está disponível/)).toBeVisible();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('does not reveal another account’s selections when a previous write resolves after a session switch', async () => {
    authenticate();
    const pending = deferred();
    const started = deferred();
    const readBack = deferred();
    let removed = false;
    server.use(
      http.post(contextUrl, () => HttpResponse.json(context)),
      http.get(checksUrl, ({ request }) => {
        if (new URL(request.url).searchParams.get('user_id') === `eq.${otherId}`) {
          return HttpResponse.json([{ ...check, user_id: otherId, criterion_index: 1 }]);
        }
        if (removed) readBack.resolve();
        return HttpResponse.json(removed ? [] : [check]);
      }),
      http.delete(checksUrl, async () => {
        started.resolve();
        await pending.promise;
        removed = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    function SwitchAccount() {
      const [id, setId] = useState(ownerId);
      return <>
        <button type="button" onClick={() => { user = learner(otherId); setId(otherId); }}>{id}</button>
        <ul><UnitOutcomeItem outcome={outcome} index={0} school /></ul>
      </>;
    }
    renderWithProviders(<SwitchAccount />);
    fireEvent.click(screen.getByText('Como rever o teu trabalho'));
    const first = await screen.findByRole('checkbox', { name: context.criteria[0] });
    expect(first).toBeChecked();
    try {
      fireEvent.click(first);
      await started.promise;
      fireEvent.click(screen.getByRole('button', { name: ownerId }));
      expect(await screen.findByRole('checkbox', { name: context.criteria[0] })).not.toBeChecked();
    } finally {
      pending.resolve();
    }
    await readBack.promise;
    expect(screen.getByRole('checkbox', { name: context.criteria[1] })).toBeChecked();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
