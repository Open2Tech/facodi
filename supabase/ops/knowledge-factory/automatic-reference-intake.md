# Automatic admission of scoped original references

Deployed 2026-11-29 after PR258 merged ca907820, CI3/3. Existing snapshot and outbox schedules only. No new provider calls, schedules, catalog publication, stock operation or QC approval.

- Eligible only new relations from 2026-11-29 00:50 UTC with explicit approved metadata curation, verified original source evidence, recorded contextual rationale, public active UC/course/object, canonical URL and unique source identity. Existing source-evidence batches and already receipted relations excluded. Historical backlog intentionally excluded; operator retains manual admission for other scopes.
- Odoo action1185 adds at most one reference mission/day and only when no pending reference mission and existing manufacturing capacity remains (two new MOs/day, six open). Existing snapshot links exact receipt and dispatcher handles native production; existing outbox reads one exact new mission via read-only JSON2 and calls existing source verification function, then subsequent snapshots handle ready/production/closure. No new parallel queue.
- If source preparation fails, separate rejected receipt records safe reason and suppresses auto retry for that relation; operator can verify/retry manually and resolve pending mission. A stuck reference mission can pause new reference admission, but does not block other recipes. Not claiming full unattended recovery.
- Actual verification: default candidate set empty; historical read-only query found one existing eligible reference (Contabilidade Pública) but not admitted or changed. Anon candidate RPC and authenticated intake RPC denied. Actual snapshot HTTP200 and existing outbox empty/success. Exactly one existing reference mission134, no new mission or OF. Positive live automatic admission not yet exercised because no new qualifying relation and daily order capacity already used.
- Actual completion notifications MO10/MO11, mail32/33 were outgoing with no failure; targeted native mail.send completed and readback state sent/sent, no failure. Inbox acceptance not verified. No other mail sent, no duplicate records.
- Rollback: remove snapshot intake key and outbox intake call; remove action block using exact SHA, keep receipts and history. No changes to existing original-link delivery, source validation, independent QC or normal mail queue.

## Applied action1185 block · SHA 837a3c5a14912bd352a78248834ffe08765a0eb7023f426f701b30ea662e8937

```python
# KF-REFERENCE-AUTO-INTAKE-v1: only new explicitly approved source references, no historical backfill.
intake = payload.get('kf_reference_intake',[])
if isinstance(intake,list) and len(intake)<=20 and env['ir.config_parameter'].sudo().get_param('facodi.kf.production.enabled','False').lower() in ['true','1','yes']:
    Task = env['project.task']
    MO = env['mrp.production']
    central = [('project_id','=',1),('company_id','=',1),('name','=like','KF · Produção v1 · Referência · %')]
    today = str(datetime.datetime.utcnow().date())
    open_count = MO.search_count([('company_id','=',1),('project_id','=',1),('origin','=like','KF-MISSION-%'),('state','not in',['done','cancel'])])
    daily_count = MO.search_count([('company_id','=',1),('origin','=like','KF-MISSION-%'),('create_date','>=',today+' 00:00:00')])
    admitted = 0
    if open_count<6 and daily_count<2 and not Task.search_count(central+[('stage_id','in',[15,16,17,18,19,21])]) and not Task.with_context(active_test=False).search_count(central+[('create_date','>=',today+' 00:00:00')]):
        for item in intake:
            if not isinstance(item,dict) or item.get('contract')!='reference_intake.v1':
                continue
            rel,vid,unit,slug,why = [item.get(k) for k in ['relation_id','source_id','unit_code','course_slug','context']]
            if not isinstance(rel,str) or len(rel)!=36 or any(c not in '0123456789abcdef-' for c in rel) or not isinstance(vid,str) or len(vid)!=11 or any(c not in 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-' for c in vid):
                continue
            if not isinstance(unit,str) or not 1<=len(unit)<=40 or any(c not in 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_.-' for c in unit) or not isinstance(slug,str) or not 1<=len(slug)<=120 or any(c not in 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-' for c in slug) or not isinstance(why,str) or not 40<=len(why)<=1000:
                continue
            tag = 'KF-REFERENCE-AUTO-v1: '+rel
            if Task.with_context(active_test=False).search_count(central+[('description','ilike',tag)]):
                continue
            safe = why.replace('&','&amp;').replace('<','&lt;').replace('>','&gt;')
            desc = '<p>KF-MRP: KF-REFERENCE</p><p>KF-QTY: 1</p><p>'+tag+'</p><p>UC: '+unit+' · '+slug+'</p><p>https://www.youtube.com/watch?v='+vid+'</p><p>'+safe+'</p><p>Associação editorial pública existente; verificar fonte original. Sem revisão integral, nova publicação ou aprovação institucional.</p>'
            Task.with_context(tracking_disable=True,mail_create_nosubscribe=True).create({'name':'KF · Produção v1 · Referência · '+unit+' · '+vid,'project_id':1,'company_id':1,'stage_id':15,'priority':'0','description':desc})
            admitted += 1
            break
    body += '<p>ATLAS · Referências novas elegíveis: '+str(len(intake))+' · missões admitidas: '+str(admitted)+'. Limite: uma missão nova/dia, sem fila paralela.</p>'

```
