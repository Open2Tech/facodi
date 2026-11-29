# Odoo · read-only backend observability and cycle reporting

Applied 2026-11-29. Odoo Studio-compatible custom ORM fields and inherited forms, not a graphical Studio session. Scope internal users (base.group_user); readonly UI fields do not by themselves constitute an ORM write ACL. No student data, prompts or credentials projected.

## Live configuration

- 12 manual custom fields: project.task 23233/23234; mrp.production 23235/23236/23237; mrp.workorder 23238/23239/23253; quality.check 23240/23241/23255; mrp.routing.workcenter 23251. Stored trace on task/MO, nonstored related fields on workorder/QC. All readonly and internal group.
- Inherited form views 4131–4135 on task, MO, WO, QC and recipe operation. All five resolved via native get_view; readonly confirmed in final XML. Actual browser rendering not tested.
- 42 existing recipe operations across eight BoMs populated with intended responsibilities; not execution evidence. Workorders and QC inherit the plan.
- SQL trace projection uses historical hash-verified source receipts, exact authorized manifest binding at Odoo, safe ID/value rendering, latest matching lexical job. Current MRP eligibility and catalog published flag separate. Snapshot action 783 SHA 4ef4e62633d44966e498f3087d029120af0aa91aebcb1fdc01a1a564195e95df, existing webhook only; 4 lots/14 resources read back; MO4/7/8/9, tasks125/130/131/132 and Control Tower. WO33 and QC28 related readback verified.
- Concurrent catalog change: 9 objects for missions130–132 now active/published with publication_basis user_authorized_metadata_based_public_reference; 3 current MRP source manifests excluded by existing eligibility contract. Trace explicitly displays divergence; do not infer QC or release; no gate changed. Initial trace only returned 125 due to coupling to current projection; second migration separates historical receipt from current eligibility. First attempt of second migration rolled back syntax error, corrected.
- Notification cron66 every 30 min, uses existing private Odoo system parameters facodi.kf.notifications.enable/email_to/email_from; outgoing sender domain filter matches configured domain. No hardcoded addresses. Only future completed native KF orders, all WOs done and all associated QCs pass, exact company/project/mission/recipe, one queued email per MO with durable mail ID and unique subject; standard Odoo mail queue delivers. No historical backfill or test mail. Direct trigger succeeded at 00:20:31, failure_count 0 and zero eligible cycles, zero queued reports. Positive completed-cycle delivery remains unverified. Independent scheduler isolates reporting from production, not a duplicate production runner.
- Rollback: deactivate cron66; disable views 4131–4135, preserve custom fields/values for audit; revert only KF-BACKEND-TRACE-v1 block using SHA comparison, remove key from snapshot payload, retain migrations/history. Do not modify quality outcomes or publication states.

## Applied action 783 block

```python
    # KF-BACKEND-TRACE-v1: read-only operator projection, not an approval.
    trace = payload.get('kf_backend_trace')
    if isinstance(trace,dict) and trace.get('contract')=='kf_backend_trace.v1' and trace.get('scope')=='observed_resource_evidence_only':
        rows = trace.get('batches',[])
        allowed = env['ir.config_parameter'].sudo().get_param('facodi.kf.mrp.evidence.manifest.v1','').split(';')
        if isinstance(rows,list) and len(rows)<=20:
            overview = []
            for batch in rows:
                if not isinstance(batch,dict):
                    continue
                tid,qty,receipt,digest,items = batch.get('task_id'),batch.get('count'),batch.get('receipt_id'),batch.get('evidence_hash'),batch.get('items')
                if not isinstance(tid,int) or isinstance(tid,bool) or tid<=0 or not isinstance(qty,int) or isinstance(qty,bool) or not 1<=qty<=20 or not isinstance(receipt,str) or len(receipt)!=36 or any(c not in '0123456789abcdef-' for c in receipt) or not isinstance(digest,str) or len(digest)!=64 or any(c not in '0123456789abcdef' for c in digest) or not isinstance(items,list) or len(items)!=qty:
                    continue
                if '|'.join([str(tid),'KF-BOM-RESOURCE','KF-RESOURCE',str(qty),receipt,digest]) not in allowed:
                    continue
                task = env['project.task'].search([('id','=',tid),('project_id','=',1),('company_id','=',1),('name','=like','KF · Produção v1 · %')],limit=1)
                if not task:
                    continue
                orders = env['mrp.production'].search([('origin','=','KF-MISSION-'+str(tid)),('company_id','=',1),('project_id','=',1),('bom_id.code','=','KF-BOM-RESOURCE'),('product_id.default_code','=','KF-RESOURCE'),('state','!=','cancel')],limit=2)
                if len(orders)>1 or (orders and orders.product_qty!=qty):
                    continue
                lines = ['SUPABASE · evidência observada (não revisão integral)','Missão '+str(tid)+' | '+str(qty)+' recursos','Recibo '+receipt,'Hash '+digest,'Origem histórica: YouTube oEmbed HTTP 200; identidade verificada no recibo.','Projeção MRP atual: '+('elegível' if batch.get('current_mrp_projection') is True else 'não elegível / reconciliar contrato; não implica rejeição de conteúdo.') ]
                seen_vid = set()
                av_done = 0
                quota_errors = 0
                for item in items:
                    if not isinstance(item,dict):
                        continue
                    vid,job = item.get('video_id'),item.get('job_id')
                    if not isinstance(vid,str) or len(vid)!=11 or any(c not in 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-' for c in vid) or vid in seen_vid:
                        continue
                    seen_vid.add(vid)
                    lines.append('')
                    lines.append('YouTube: '+vid+' | estado do catálogo: '+('publicado/ativo' if item.get('catalog_published') is True else 'não publicado ou não confirmado'))
                    if isinstance(job,str) and len(job)==36 and all(c in '0123456789abcdef-' for c in job):
                        lines.append('Job: '+job)
                        lexical = item.get('lexical')
                        if lexical in ['lexical_support','ambiguous_or_no_match']:
                            lines.append('SQL · kf_review_video_candidate_v1: '+lexical)
                        if item.get('title_support')=='lexical_support':
                            lines.append('SQL · kf_verified_title_lexical_support_v1: lexical_support (advisory)')
                        av = item.get('av')
                        if av in ['running','partial_av_evidence','metadata_only_or_no_av','failed','expired']:
                            lines.append('AV · kf_dispatch_private_av_v2: '+av)
                        elif av=='not_attempted':
                            lines.append('AV: aguarda execução')
                        else:
                            lines.append('AV: estado não classificado')
                        if av=='partial_av_evidence':
                            av_done += 1
                        if item.get('provider') in ['gemini','openai']:
                            model = item.get('model')
                            lines.append('Fornecedor primário: '+item['provider']+(' / '+model if isinstance(model,str) and len(model)<=80 and all(c in 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789._-' for c in model) else ''))
                        if item.get('confirmation_provider') in ['gemini','openai']:
                            lines.append('Confirmação independente: '+item['confirmation_provider']+(' · quota esgotada' if item.get('confirmation_error')=='ai_quota' else ' · sem garantia de consenso'))
                        if item.get('confirmation_error')=='ai_quota':
                            quota_errors += 1
                        if item.get('consensus') is True:
                            lines.append('Correspondência acordada entre fornecedores registada; confirmar escopo.')
                    else:
                        lines.append('Classificação: ainda sem job observado.')
                if len(seen_vid)!=qty:
                    continue
                lines.append('')
                lines.append('Próximos passos previstos: classificação → revisão independente → libertação autorizada. O estado nativo de qualidade prevalece.')
                summary = '\n'.join(lines)
                stamp = datetime.datetime.utcnow()
                vals = {'x_studio_kf_backend':summary,'x_studio_kf_observed_at':stamp}
                task.with_context(tracking_disable=True).write(vals)
                if orders:
                    orders.with_context(tracking_disable=True).write(vals)
                overview.append('Missão '+str(tid)+': '+str(qty)+' fontes; '+str(av_done)+' AV parciais; '+str(quota_errors)+' confirmações bloqueadas por quota; projeção MRP '+('elegível' if batch.get('current_mrp_projection') is True else 'não elegível')+'.')
            if overview:
                record.with_context(tracking_disable=True).write({'x_studio_kf_backend':'SUPABASE · lotes com evidência de origem\n'+'\n'.join(overview)+'\nConsultar a missão e a ordem de fabrico para jobs, ferramentas e resultados.','x_studio_kf_observed_at':datetime.datetime.utcnow()})

```

## Applied cron66 code

```python
# KF-CYCLE-REPORT-v1 — only completed native manufacturing cycles, one queued email per order.
params = env['ir.config_parameter'].sudo()
if params.get_param('facodi.kf.notifications.enable','False').strip().lower() in ['true','1','yes']:
    recipient = params.get_param('facodi.kf.notifications.email_to','').strip()
    sender = params.get_param('facodi.kf.notifications.email_from','').strip()
    if recipient.count('@')==1 and sender.count('@')==1 and all(c not in recipient+sender for c in '\n\r,; <>') and sender.lower().endswith('@facodi.com'):
        Mail = env['mail.mail'].sudo()
        orders = env['mrp.production'].search([('company_id','=',1),('project_id','=',1),('origin','=like','KF-MISSION-%'),('state','=','done'),('date_finished','>=','2026-11-29 00:10:00'),('x_studio_kf_report_mail_id','=',0)],order='date_finished,id',limit=20)
        for mo in orders:
            suffix = (mo.origin or '').split('KF-MISSION-',1)[-1]
            if not suffix.isdigit() or not (mo.product_id.default_code or '').startswith('KF-') or not (mo.bom_id.code or '').startswith('KF-BOM-'):
                continue
            task = env['project.task'].search([('id','=',int(suffix)),('company_id','=',1),('project_id','=',1),('name','=like','KF · Produção v1 · %')],limit=1)
            works = mo.workorder_ids
            checks = mo.check_ids
            if not task or not works or len(checks)!=len(works) or set(checks.mapped('workorder_id').ids)!=set(works.ids) or any(w.state!='done' for w in works) or any(q.quality_state!='pass' for q in checks):
                continue
            subject = 'FACODI · Ciclo MRP concluído · '+mo.origin+' · MO '+str(mo.id)
            old = Mail.search([('subject','=',subject)],limit=2)
            if len(old)==1:
                mo.with_context(tracking_disable=True).write({'x_studio_kf_report_mail_id':old.id})
                continue
            if old:
                continue
            title = str(task.name or '').replace('&','&amp;').replace('<','&lt;').replace('>','&gt;')
            report = '<h2>FACODI · Ciclo de produção concluído</h2><p>'+title+'</p><p>Ordem: '+str(mo.id)+' · Missão '+suffix+' · Produto: '+str(mo.product_id.default_code).replace('&','&amp;').replace('<','&lt;').replace('>','&gt;')+' · Quantidade: '+str(mo.product_qty)+'</p><p>Operações concluídas: '+str(len(works))+'/'+str(len(works))+' · Quality Checks aprovados: '+str(len(checks))+'/'+str(len(checks))+' · Conclusão registada UTC: '+str(mo.date_finished)+'</p><ul>'
            for work in works.sorted('sequence'):
                report += '<li>'+str(work.name or '').replace('&','&amp;').replace('<','&lt;').replace('>','&gt;')+' · concluída</li>'
            report += '</ul><p>Conclusão nativa MRP; não implica publicação curricular, revisão integral de conteúdos ou aprendizagem demonstrada.</p>'
            if mo.x_studio_kf_backend:
                trace = str(mo.x_studio_kf_backend)[:10000].replace('&','&amp;').replace('<','&lt;').replace('>','&gt;')
                report += '<h3>Última observação do backend</h3><p>UTC: '+str(mo.x_studio_kf_observed_at or 'não disponível')+'</p><pre>'+trace+'</pre>'
            report += '<p><a href="https://edu-facodi.odoo.com/web#id='+str(mo.id)+'&amp;model=mrp.production&amp;view_type=form">Consultar ordem de fabrico</a> · <a href="https://edu-facodi.odoo.com/web#id='+suffix+'&amp;model=project.task&amp;view_type=form">Consultar missão</a></p>'
            mail = Mail.create({'subject':subject,'body_html':report,'email_to':recipient,'email_from':sender,'auto_delete':False})
            mo.with_context(tracking_disable=True).write({'x_studio_kf_report_mail_id':mail.id})

```

## Consolidation on 2026-11-29

The prior snapshot code above is historical. The two additional applied SQL migrations project actual provider token usage, timestamps, confirmation model and explicit delivered reference scope. The current action 783 trace block is below (SHA 574493a695d46bf28afeb52ea04806923cd5dbd21c842251e1e2a12e935eb0ae). All four manifests and 14 source references passed the exact existing publication scope function; Odoo readback MO4/7/8/9 5/5,2/2,3/3,4/4 reference delivery. Native resource MOs remain progress and independent editorial quality checks retain their original meaning. Do not treat the reference scope as an independent review or use it to approve a stricter check.

The notification cron66 was corrected to query native quality.check by production_id rather than mo.check_ids, which can be empty despite actual checks. Multiple checks per operation are allowed; every workorder still must be completed and have associated passing checks, and all order checks must pass. Direct trigger succeeded; subsequent cron read refused by connector. Positive mail delivery not demonstrated.

```python
    # KF-BACKEND-TRACE-v1: read-only operator projection, not an approval.
    trace = payload.get('kf_backend_trace')
    if isinstance(trace,dict) and trace.get('contract')=='kf_backend_trace.v1' and trace.get('scope')=='observed_resource_evidence_only':
        rows = trace.get('batches',[])
        allowed = env['ir.config_parameter'].sudo().get_param('facodi.kf.mrp.evidence.manifest.v1','').split(';')
        if isinstance(rows,list) and len(rows)<=20:
            overview = []
            for batch in rows:
                if not isinstance(batch,dict):
                    continue
                tid,qty,receipt,digest,items = batch.get('task_id'),batch.get('count'),batch.get('receipt_id'),batch.get('evidence_hash'),batch.get('items')
                if not isinstance(tid,int) or isinstance(tid,bool) or tid<=0 or not isinstance(qty,int) or isinstance(qty,bool) or not 1<=qty<=20 or not isinstance(receipt,str) or len(receipt)!=36 or any(c not in '0123456789abcdef-' for c in receipt) or not isinstance(digest,str) or len(digest)!=64 or any(c not in '0123456789abcdef' for c in digest) or not isinstance(items,list) or len(items)!=qty:
                    continue
                if '|'.join([str(tid),'KF-BOM-RESOURCE','KF-RESOURCE',str(qty),receipt,digest]) not in allowed:
                    continue
                task = env['project.task'].search([('id','=',tid),('project_id','=',1),('company_id','=',1),('name','=like','KF · Produção v1 · %')],limit=1)
                if not task:
                    continue
                orders = env['mrp.production'].search([('origin','=','KF-MISSION-'+str(tid)),('company_id','=',1),('project_id','=',1),('bom_id.code','=','KF-BOM-RESOURCE'),('product_id.default_code','=','KF-RESOURCE'),('state','!=','cancel')],limit=2)
                if len(orders)>1 or (orders and orders.product_qty!=qty):
                    continue
                lines = ['SUPABASE · evidência observada (não revisão integral)','Missão '+str(tid)+' | '+str(qty)+' recursos','Recibo '+receipt,'Hash '+digest,'Origem histórica: YouTube oEmbed HTTP 200; identidade verificada no recibo.','Projeção MRP atual: '+('elegível' if batch.get('current_mrp_projection') is True else 'não elegível / reconciliar contrato; não implica rejeição de conteúdo.') ]
                seen_vid = set()
                av_done = 0
                reference_done = 0
                quota_errors = 0
                for item in items:
                    if not isinstance(item,dict):
                        continue
                    vid,job = item.get('video_id'),item.get('job_id')
                    if not isinstance(vid,str) or len(vid)!=11 or any(c not in 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-' for c in vid) or vid in seen_vid:
                        continue
                    seen_vid.add(vid)
                    if item.get('reference_scope_delivered') is True and batch.get('current_mrp_projection') is True:
                        reference_done += 1
                    lines.append('')
                    lines.append('YouTube: '+vid+' | estado do catálogo: '+('publicado/ativo' if item.get('catalog_published') is True else 'não publicado ou não confirmado'))
                    if item.get('reference_scope_delivered') is True and batch.get('current_mrp_projection') is True:
                        lines.append('Referência pública: entregue no escopo de ligação original; não equivale a revisão integral.')
                    if isinstance(job,str) and len(job)==36 and all(c in '0123456789abcdef-' for c in job):
                        lines.append('Job: '+job)
                        lexical = item.get('lexical')
                        if lexical in ['lexical_support','ambiguous_or_no_match']:
                            lines.append('SQL · kf_review_video_candidate_v1: '+lexical)
                        if item.get('title_support')=='lexical_support':
                            lines.append('SQL · kf_verified_title_lexical_support_v1: lexical_support (advisory)')
                        av = item.get('av')
                        if av in ['running','partial_av_evidence','metadata_only_or_no_av','failed','expired','request_failed']:
                            lines.append('AV · kf_dispatch_private_av_v2: '+av)
                        elif av=='not_attempted':
                            lines.append('AV: aguarda execução')
                        else:
                            lines.append('AV: estado não classificado')
                        usage = item.get('usage')
                        if isinstance(usage,dict):
                            inp,out = usage.get('input_tokens'),usage.get('output_tokens')
                            if all(isinstance(n,int) and not isinstance(n,bool) and 0<=n<=100000000 for n in [inp,out]):
                                lines.append('Tokens reportados (última análise): '+str(inp)+' entrada / '+str(out)+' saída; não inclui necessariamente todos os fornecedores.')
                        for key,label in [('started_at','Início UTC'),('finished_at','Fim UTC')]:
                            val = item.get(key)
                            if isinstance(val,str) and 10<=len(val)<=40 and all(c in '0123456789TtZz:+-.' for c in val):
                                lines.append(label+': '+val)
                        cm = item.get('confirmation_model')
                        if isinstance(cm,str) and 1<=len(cm)<=80 and all(c in 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789._-' for c in cm):
                            lines.append('Modelo de confirmação: '+cm)
                        if av=='partial_av_evidence':
                            av_done += 1
                        if item.get('provider') in ['gemini','openai']:
                            model = item.get('model')
                            lines.append('Fornecedor primário: '+item['provider']+(' / '+model if isinstance(model,str) and len(model)<=80 and all(c in 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789._-' for c in model) else ''))
                        if item.get('confirmation_provider') in ['gemini','openai']:
                            lines.append('Confirmação independente: '+item['confirmation_provider']+(' · quota esgotada' if item.get('confirmation_error')=='ai_quota' else ' · sem garantia de consenso'))
                        if item.get('confirmation_error')=='ai_quota':
                            quota_errors += 1
                        if item.get('consensus') is True:
                            lines.append('Correspondência acordada entre fornecedores registada; confirmar escopo.')
                    else:
                        lines.append('Classificação: ainda sem job observado.')
                if len(seen_vid)!=qty:
                    continue
                lines.append('')
                lines.append('Entrega de referências públicas: '+str(reference_done)+'/'+str(qty)+'.')
                lines.append('A revisão aprofundada é uma atividade distinta; os controlos nativos da receita atual permanecem aplicáveis.')
                summary = '\n'.join(lines)
                stamp = datetime.datetime.utcnow()
                vals = {'x_studio_kf_backend':summary,'x_studio_kf_observed_at':stamp}
                task.with_context(tracking_disable=True).write(vals)
                if orders:
                    orders.with_context(tracking_disable=True).write(vals)
                overview.append('Missão '+str(tid)+': '+str(qty)+' fontes; '+str(reference_done)+' referências entregues; '+str(av_done)+' AV parciais; '+str(quota_errors)+' confirmações bloqueadas por quota; projeção MRP '+('elegível' if batch.get('current_mrp_projection') is True else 'não elegível')+'.')
            if overview:
                record.with_context(tracking_disable=True).write({'x_studio_kf_backend':'SUPABASE · lotes com evidência de origem\n'+'\n'.join(overview)+'\nConsultar a missão e a ordem de fabrico para jobs, ferramentas e resultados.','x_studio_kf_observed_at':datetime.datetime.utcnow()})

```
