"""Synthetic CPython regression of the native fragment, not Odoo safe_eval or production."""
import datetime
import unittest
from pathlib import Path

FRAGMENT = compile(Path(__file__).with_name('external_maintenance_intake.py').read_text(encoding='utf-8'), 'external_maintenance_intake.py', 'exec')
TODAY = datetime.datetime.utcnow().date().isoformat()

def item(key='a', **overrides):
    return dict(subject_id='12345678-1234-d123-1234-123456789abc', source_version='b'*64,
                incident_key=key*64, check_id='87654321-4321-a123-1234-123456789abc',
                title='Synthetic reference', source_url='https://example.org/ref?a=1&b=2',
                check_status='requires_review', checked_at='2026-12-03T09:00:00+00:00',
                affected_units=39, affected_courses=1, publication_authorized=False,
                demand_resolved=False) | overrides

class Tasks:
    def __init__(self, rows=()):
        self.rows = list(rows)
        self.created = []
    def with_context(self, **kw):
        return self
    def search_count(self, domain):
        def matches(row):
            for field, op, expected in domain:
                value = row.get(field)
                if op == '=' and value != expected: return False
                if op == 'in' and value not in expected: return False
                if op == 'ilike' and expected.lower() not in str(value).lower(): return False
                if op == '=like' and not str(value).startswith(expected.removesuffix('%')): return False
                if op == '>=' and str(value) < expected: return False
                if op not in ('=', 'in', 'ilike', '=like', '>='): raise AssertionError(op)
            return True
        return sum(matches(r) for r in self.rows)
    def create(self, values):
        self.created.append(values)
        self.rows.append(dict(values, active=True, create_date=TODAY+' 12:00:00'))

class Params:
    def __init__(self, enabled): self.enabled = enabled
    def sudo(self): return self
    def get_param(self, key, fallback):
        assert key == 'facodi.kf.production.enabled'
        return self.enabled

def native_row(key='a', **overrides):
    return dict(project_id=1, company_id=1, name='KF · Manutenção externa · Synthetic',
                stage_id=15, active=True, create_date='2026-01-01 00:00:00',
                description='KF-EXTERNAL-INCIDENT-v1: '+key*64) | overrides

def run(tasks, items, enabled='True', **overrides):
    intake = dict(contract='external_maintenance_intake.v1', scope='native_triage_only', items=items) | overrides
    plan = dict(contract='curricular_demand_plan.v1', scope='catalog_observation_only', external_maintenance=intake)
    ctx = dict(payload={'kf_demand_plan':plan}, env={'project.task':tasks,'ir.config_parameter':Params(enabled)}, datetime=datetime, body='baseline')
    exec(FRAGMENT, ctx)
    return ctx['body']

class IntakeTests(unittest.TestCase):
    def test_existing_episode_skipped_and_next_admitted(self):
        tasks=Tasks([native_row()]); body=run(tasks,[item(),item('c')]); self.assertEqual(len(tasks.created),1)
        self.assertIn('KF-EXTERNAL-INCIDENT-v1: '+'c'*64,tasks.created[0]['description'])
        self.assertIn('&amp;b=2',tasks.created[0]['description']); self.assertEqual(tasks.created[0]['stage_id'],15)
        self.assertIn('1 admissões automáticas',body)
        run(tasks,[item(),item('c'),item('d')]); self.assertEqual(len(tasks.created),1)
    def test_archived_episode_blocks_duplicate(self):
        tasks=Tasks([native_row(active=False)]); run(tasks,[item()]); self.assertFalse(tasks.created)
    def test_daily_cap_includes_archived(self):
        tasks=Tasks([native_row(active=False,description='KF-EXTERNAL-AUTO-v1: '+'a'*64,create_date=TODAY+' 00:01:00')]);run(tasks,[item('c')]);self.assertFalse(tasks.created)
    def test_open_cap_includes_blocked(self):
        tasks=Tasks([native_row(),native_row('c',stage_id=21)]);run(tasks,[item('d')]);self.assertFalse(tasks.created)
    def test_disabled(self):
        tasks=Tasks();run(tasks,[item()],enabled='False');self.assertFalse(tasks.created)
    def test_wrong_contract_and_oversized(self):
        tasks=Tasks();run(tasks,[item()],contract='unknown');run(tasks,[item()]*7);self.assertFalse(tasks.created)
    def test_invalid_identity_flags_url_and_counts(self):
        tasks=Tasks()
        for invalid in [item(subject_id='bad'),item(incident_key='g'*64),item(publication_authorized=True),item(demand_resolved=True),item(source_url='javascript:alert(1)'),item(affected_units=True),item(check_status='page_resolved'),item(title='<script>')]:
            run(tasks,[invalid]);self.assertFalse(tasks.created)
    def test_incomplete_or_wrong_scope(self):
        tasks=Tasks();run(tasks,[{}]);run(tasks,[item()],scope='unknown');self.assertFalse(tasks.created)
    def test_one_admission_per_call(self):
        tasks=Tasks();run(tasks,[item(),item('c')]);self.assertEqual(len(tasks.created),1)

if __name__ == '__main__': unittest.main()
