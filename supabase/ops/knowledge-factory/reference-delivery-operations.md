# Knowledge Factory · reference delivery and production handover

Observed 2026-11-29. New native product KF-REFERENCE (10), BoM KF-BOM-REFERENCE (9), operations and quality points 43–45. Original-link verification and contextualization only, not an independent editorial review or validated-content product. Eight existing recipes unchanged; total nine recipes and 45 operations. Uses existing dispatcher 1181, snapshot child 1185, reconciler 1183, native cron63, Supabase snapshot and existing outbox cron11; no new scheduler or AI provider call. Existing strong-review orders stay open under their original criteria.

## Actual acceptance
- Mission133 / MO10 Ethics and Social Responsibility: existing dispatcher selected priority diagnosis, real snapshot completed 5/5 workorders and 5/5 QCs, cron63 closed native order, diagnosis receipt applied after narrow escaped-HTML wrapper correction.
- Mission134 / MO11 Roman Archaeology, original ERA Arqueologia video eo-Mok6YpvI (existing public approved relation, not a new publication). Fresh oEmbed HTTP200 verified title/author; actual contextual justification, private receipt/digest; stage15→16 by snapshot, native cron63 dispatched within daily/open caps, snapshot completed 3/3 native WOs/QCs, cron63 marked done, reverse JSON-2 read of exact MO, three checks and three workorders matched hash and applied receipt. No stock components or physical movements. No full content, license to reproduce, institutional approval or independent review claim.
- Both native orders done; both Supabase receipts applied. Replay of existing outbox returned empty. Only pending reference receipts enter the bounded manifest; completed receipts no longer consume its limit. Existing cron11 invokes diagnosis runner that also invokes reference pull. Reference receipt intake currently operator initiated (task + scoped prepare function), automatic lifecycle thereafter. Oldest pending reference may need intervention if it stalls; no guarantee of unattended recovery in every failure mode.
- Cron66 queued actual completion mails 32 and 33; replay produced exactly the same two records, state outgoing at final check. SMTP/inbox delivery not verified. No test mail or historical backfill.
- Native scheduler directly triggered for real acceptance, not a claim of unattended execution over multiple days. Existing AV quota, independent editorial review and curation remain separate. Some API calls for creating nested configuration failed; verified target with authorized Odoo1 connector and created native operations/QCPs there. No permission changes.
- Final metrics: 878/881 UCs with direct materials, 572 editorial, 570 >=5 materials, 97 editorial + structured, 12 substantive single. Mirror ledger 4969/4969 slides, 66/66 channels (local ledger, not fresh remote HTML audit). PR257 merged bed66555 after CI3/3; PR254 merged. 

## Operational guidance
Control Tower task109, existing native MRP and quality views. For ordinary references keep original URL, identity, contextual scope and current approved public relation. Strong validation/reuse rights, sensitive claims and new content follow original recipe. Only prepare a reference receipt for an actual deliverable; do not manufacture new orders merely to inflate metrics. No student data or credentials in logs. On incidents hold affected mission; do not fake passes or retry expensive providers blindly. Revert action patches via exact SHA comparison; disable new recipe intake in dispatcher and keep history/receipts. Existing scheduled operations continue; engineering handover does not establish fully autonomous or self-adaptive operation across every recipe.

## Live action revisions
### Action 1181 · SHA 9972fe7cba3481615ee7a7f2b38a7646fd5fd06b1a58b35645e47237320fc26b

```python
if env['ir.config_parameter'].sudo().get_param('facodi.kf.production.enabled','False').lower() in ['true','1','yes']:
    MO = env['mrp.production']
    Task = env['project.task']
    today = str(datetime.datetime.utcnow().date())
    recipes = {'KF-RESOURCE':(1,1),'KF-SEQUENCE':(2,2),'KF-UNIT':(3,3),'KF-MAINT':(4,4),'KF-COURSE':(6,5),'KF-LESSON':(7,6),'KF-CURATION':(8,7),'KF-DIAGNOSIS':(9,8),'KF-REFERENCE':(10,9)}
    # KF-CAPACITY-v2: maximum two new digital orders/day, one per scheduler invocation, six open.
    count = MO.search_count([('company_id','=',1),('origin','=like','KF-MISSION-%'),('create_date','>=',today+' 00:00:00')])
    open_count = MO.search_count([('company_id','=',1),('project_id','=',1),('origin','=like','KF-MISSION-%'),('state','not in',['done','cancel'])])
    domain = [('project_id','=',1),('company_id','=',1),('stage_id','=',16),('name','=like','KF · Produção v1 · %')]
    if count<2 and open_count<6:
        tasks = Task.search(domain,order='priority desc,id asc',limit=40)
        for task in tasks:
            origin = 'KF-MISSION-'+str(task.id)
            if MO.search_count([('company_id','=',1),('origin','=',origin)]):
                continue
            desc = str(task.description or '')
            code = desc.split('KF-MRP: ',1)[1].split('<',1)[0].strip() if 'KF-MRP: ' in desc else ''
            qty = desc.split('KF-QTY: ',1)[1].split('<',1)[0].strip() if 'KF-QTY: ' in desc else '1'
            if code not in recipes or not qty.isdigit() or not 1<=int(qty)<=20 or (code!='KF-RESOURCE' and int(qty)!=1):
                continue
            if code=='KF-REFERENCE' and ('KF-REFERENCE-DELIVERY-v1: ' not in desc or not task.name.startswith('KF · Produção v1 · Referência · ')):
                continue
            pid,bid = recipes[code]
            product = env['product.product'].search([('id','=',pid),('default_code','=',code),('is_storable','=',False),('sale_ok','=',False),('purchase_ok','=',False)],limit=1)
            bom = env['mrp.bom'].search([('id','=',bid),('product_tmpl_id','=',product.product_tmpl_id.id),('company_id','in',[False,1])],limit=1) if product else False
            if not bom or bom.bom_line_ids or bom.byproduct_ids or product.standard_price!=0:
                continue
            # KF-QCP-PREFLIGHT-v1: do not create new digital orders without complete active quality coverage.
            ops = bom.operation_ids
            points = env['quality.point'].search([('active','=',True),('company_id','=',1),('team_id','=',2),('test_type_id','=',7),('measure_frequency_type','=','all'),('measure_on','in',['operation','product']),('product_ids','in',[pid]),('picking_type_ids','in',[11]),('operation_id','in',ops.ids)])
            if not ops or len(points)!=len(ops) or set(points.mapped('operation_id').ids)!=set(ops.ids):
                log('KF MRP preflight: missing or duplicate quality coverage for mission '+str(task.id)+' / '+code,level='warning')
                continue
            order = MO.with_context(tracking_disable=True,mail_create_nosubscribe=True).create({'product_id':pid,'bom_id':bid,'product_qty':int(qty),'product_uom_id':1,'project_id':1,'company_id':1,'picking_type_id':11,'location_src_id':5,'location_dest_id':5,'origin':origin})
            task.message_post(subject='KF-MRP-DRAFT-v1',body='Ordem de fabrico digital preparada: '+order.name+'. Rascunho, sem confirmação nem movimentos validados.',subtype_xmlid='mail.mt_note',message_type='comment')
            break
```

### Action 1183 · SHA 7bdaee945f266538b64aec92862410d7e613e6b9ce393578f50b2eb456263810

```python
    # KF-REFERENCE-CLOSE-v1: scoped original-link delivery, not a validated-content release.
    ref_orders = MO.search([('company_id','=',1),('project_id','=',1),('state','in',['to_close','done']),('origin','=like','KF-MISSION-%'),('product_id.default_code','=','KF-REFERENCE'),('bom_id.code','=','KF-BOM-REFERENCE')],order='id asc',limit=20)
    for order in ref_orders:
        suffix = order.origin.split('KF-MISSION-',1)[1]
        if not suffix.isdigit() or order.product_qty!=1 or order.qty_producing!=1 or order.product_id.is_storable or order.product_id.sale_ok or order.product_id.purchase_ok or order.product_id.standard_price!=0 or order.bom_id.bom_line_ids or order.bom_id.byproduct_ids or order.move_raw_ids or order.move_byproduct_ids or len(order.workorder_ids)!=3 or len(order.move_finished_ids)!=1:
            continue
        task = Task.search([('id','=',int(suffix)),('company_id','=',1),('project_id','=',1),('stage_id','=',20),('name','=like','KF · Produção v1 · Referência · %')],limit=1)
        if not task or env['mail.message'].search_count([('model','=','project.task'),('res_id','=',task.id),('subject','=','KF-REFERENCE-CLOSED-v1')]):
            continue
        desc = str(task.description or '')
        tag = desc.split('KF-REFERENCE-DELIVERY-v1: ',1)[1].split('<',1)[0].strip() if 'KF-REFERENCE-DELIVERY-v1: ' in desc else ''
        parts = tag.split(' · ')
        if len(parts)!=2 or len(parts[0])!=36 or any(c not in '0123456789abcdef-' for c in parts[0]) or len(parts[1])!=64 or any(c not in '0123456789abcdef' for c in parts[1]):
            continue
        proof = 'KF-REFERENCE-DELIVERY-v1: '+tag
        works = order.workorder_ids.sorted('sequence')
        checks = env['quality.check'].search([('production_id','=',order.id)])
        titles = ['KF · Referência — fonte original','KF · Referência — contexto curricular','KF · Referência — entrega pública']
        if len(checks)!=3 or set(checks.mapped('workorder_id').ids)!=set(works.ids) or any(w.state!='done' or w.move_raw_ids for w in works):
            continue
        valid = True
        for i in range(3):
            q = checks.filtered(lambda q:q.workorder_id==works[i])
            if len(q)!=1 or q.quality_state!='pass' or q.point_id.title!=titles[i] or q.point_id.operation_id!=works[i].operation_id or q.point_id.test_type_id.id!=7 or proof not in str(q.note or ''):
                valid = False
        if not valid:
            continue
        move = order.move_finished_ids
        if move.product_id!=order.product_id or move.quantity!=1:
            continue
        if order.state=='to_close' and move.state!='done' and not move.picked:
            order.button_mark_done()
        if order.state=='done' and move.state=='done' and move.picked:
            task.message_post(subject='KF-REFERENCE-CLOSED-v1',body='<p>'+proof+' · OF '+str(order.id)+' · 3/3 inspeções e operações. Apenas referência original; sem revisão integral ou nova publicação.</p>',subtype_xmlid='mail.mt_note',message_type='comment')
        break

```

### Action 1185 · SHA 2d2c5aa6787bbc343f62d45d52b715321428bc755340dd1497ba259b60f6d6ba

```python
# KF-REFERENCE-DELIVERY-CONSUMER-v1: deterministic original-link scope, never independent review.
refs = payload.get('kf_reference_delivery',[])
if isinstance(refs,list) and len(refs)<=20:
    delivered = 0
    if env['ir.config_parameter'].sudo().get_param('facodi.kf.production.enabled','False').lower() in ['true','1','yes']:
        for ref in refs:
            if not isinstance(ref,dict) or ref.get('contract')!='reference_delivery.v1' or ref.get('scope')!='original_link_only' or ref.get('source_status')!=200 or ref.get('full_content_reviewed') is not False or ref.get('catalog_change') is not False:
                continue
            tid,receipt,digest,vid,unit,relation,author,context = [ref.get(k) for k in ['task_id','receipt_id','digest','source_id','unit_code','relation_id','author','context']]
            if not isinstance(tid,int) or isinstance(tid,bool) or tid<=0 or not all(isinstance(v,str) and len(v)==36 and all(ch in '0123456789abcdef-' for ch in v) for v in [receipt,relation]) or not isinstance(digest,str) or len(digest)!=64 or any(ch not in '0123456789abcdef' for ch in digest):
                continue
            if not isinstance(vid,str) or len(vid)!=11 or any(ch not in 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-' for ch in vid) or not isinstance(unit,str) or not 1<=len(unit)<=40 or not isinstance(author,str) or not 1<=len(author)<=250 or not isinstance(context,str) or not 40<=len(context)<=1000:
                continue
            task = env['project.task'].search([('id','=',tid),('company_id','=',1),('project_id','=',1),('name','=like','KF · Produção v1 · Referência · %'),('stage_id','in',[15,16,17,20])],limit=1)
            if not task:
                continue
            desc = str(task.description or '')
            tag = 'KF-REFERENCE-DELIVERY-v1: '+receipt+' · '+digest
            if 'KF-MRP: KF-REFERENCE<' not in desc or 'KF-QTY: 1<' not in desc or 'https://www.youtube.com/watch?v='+vid not in desc or unit not in desc:
                continue
            if task.stage_id.id==15:
                if tag not in desc:
                    task.with_context(tracking_disable=True).write({'stage_id':16,'description':desc+'<p>'+tag+'</p>'})
                else:
                    task.with_context(tracking_disable=True).write({'stage_id':16})
                desc = str(task.description or '')
            if tag not in desc:
                continue
            orders = env['mrp.production'].search([('origin','=','KF-MISSION-'+str(tid)),('company_id','=',1),('project_id','=',1),('product_id.default_code','=','KF-REFERENCE'),('bom_id.code','=','KF-BOM-REFERENCE'),('state','!=','cancel')],limit=2)
            if len(orders)!=1:
                continue
            mo = orders[0]
            if mo.product_qty!=1 or mo.product_id.is_storable or mo.product_id.sale_ok or mo.product_id.purchase_ok or mo.product_id.standard_price!=0 or mo.bom_id.bom_line_ids or mo.bom_id.byproduct_ids or mo.move_raw_ids or mo.move_byproduct_ids:
                continue
            if mo.state=='draft':
                mo.action_confirm()
            works = mo.workorder_ids.sorted('sequence')
            checks = env['quality.check'].search([('production_id','=',mo.id)])
            titles = ['KF · Referência — fonte original','KF · Referência — contexto curricular','KF · Referência — entrega pública']
            if len(works)!=3 or len(checks)!=3 or set(checks.mapped('workorder_id').ids)!=set(works.ids) or any(q.quality_state=='fail' for q in checks):
                continue
            valid = True
            for i in range(3):
                check = checks.filtered(lambda q:q.workorder_id==works[i])
                if len(check)!=1 or check.point_id.title!=titles[i] or check.point_id.operation_id!=works[i].operation_id or check.point_id.test_type_id.id!=7 or (check.quality_state=='pass' and tag not in str(check.note or '')) or (works[i].state=='done' and check.quality_state!='pass'):
                    valid = False
            if not valid:
                continue
            if mo.state in ['confirmed','progress']:
                if task.stage_id.id==16:
                    task.write({'stage_id':17})
                evidence = ['oEmbed HTTP 200; fonte, título e autoria registados; URL original '+vid+'.',context,'Relação pública existente '+relation+' reconciliada; apenas ligação original, sem cópia nem revisão integral.']
                for i in range(3):
                    work = works[i]
                    check = checks.filtered(lambda q:q.workorder_id==work)
                    if work.state=='done' and check.quality_state=='pass':
                        continue
                    if work.state not in ['ready','progress'] or any(w.state!='done' for w in works[:i]):
                        break
                    if check.quality_state=='none':
                        safe = evidence[i].replace('&','&amp;').replace('<','&lt;').replace('>','&gt;')
                        check.write({'note':str(check.note or '')+'<p>'+tag+' · '+safe+'</p>'})
                        check.do_pass()
                    if check.quality_state=='pass':
                        work.button_finish()
                    else:
                        break
            if all(w.state=='done' for w in works) and all(q.quality_state=='pass' for q in checks):
                if task.stage_id.id!=20:
                    task.write({'stage_id':20})
                delivered += 1
            trace = 'SUPABASE · referência original\n'+tag+'\nYouTube: '+vid+' · '+author+'\nUC: '+unit+'\n'+context+'\nEscopo: ligação original, sem revisão integral, sem publicação nova.\nOperações e qualidade: '+str(len(works.filtered(lambda w:w.state=='done')))+'/'+str(len(works))+' · '+str(len(checks.filtered(lambda q:q.quality_state=='pass')))+'/'+str(len(checks))
            vals = {'x_studio_kf_backend':trace,'x_studio_kf_observed_at':datetime.datetime.utcnow()}
            task.with_context(tracking_disable=True).write(vals)
            mo.with_context(tracking_disable=True).write(vals)
    body += '<h3>NOVA · Referências originais</h3><p>Recibos elegíveis: '+str(len(refs))+' · entregas reconciliadas: '+str(delivered)+'. Sem revisão integral.</p>'

```
