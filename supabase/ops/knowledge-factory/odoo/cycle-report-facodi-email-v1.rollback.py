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
            # Native quality checks can exist even when mo.check_ids is empty.
            checks = env['quality.check'].search([('production_id','=',mo.id)])
            if not task or not works or not checks or not set(works.ids).issubset(set(checks.mapped('workorder_id').ids)) or any(w.state!='done' for w in works) or any(q.quality_state!='pass' for q in checks):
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
