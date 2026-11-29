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
            # FACODI email visual contract: inline/table layout, no remote assets.
            ink = '#142948'
            paper = '#fdfcf7'
            sun = '#eeff00'
            mint = '#a6e8bd'
            cyan = '#37bdd2'
            order_url = 'https://edu-facodi.odoo.com/web#id='+str(mo.id)+'&amp;model=mrp.production&amp;view_type=form'
            task_url = 'https://edu-facodi.odoo.com/web#id='+suffix+'&amp;model=project.task&amp;view_type=form'
            product = str(mo.product_id.default_code).replace('&','&amp;').replace('<','&lt;').replace('>','&gt;')
            report = '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="'+paper+'" style="border-collapse:collapse;font-family:Arial,Helvetica,sans-serif;color:'+ink+'"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#ffffff" style="max-width:600px;border:2px solid '+ink+';border-collapse:separate;border-spacing:0">'
            report += '<tr><td bgcolor="'+paper+'" style="padding:24px;border-bottom:2px solid '+ink+'"><table role="presentation" cellspacing="0" cellpadding="0"><tr><td valign="middle"><a href="https://facodi.com" style="display:inline-block;background:'+sun+';border:2px solid '+ink+';padding:6px 9px;color:'+ink+';font-size:29px;font-weight:700;text-decoration:none">F.</a></td><td style="padding-left:14px"><a href="https://facodi.com" style="color:'+ink+';font-size:25px;font-weight:700;text-decoration:none">FACODI</a><div style="font-size:12px;line-height:1.6">Um campus digital aberto.</div></td></tr></table></td></tr>'
            report += '<tr><td bgcolor="'+mint+'" style="padding:12px 24px;border-bottom:2px solid '+ink+';font-family:Consolas,monospace;font-size:12px;font-weight:700;letter-spacing:1px">KNOWLEDGE FACTORY · PRODUÇÃO CONCLUÍDA</td></tr><tr><td style="padding:28px 24px;overflow-wrap:anywhere;word-break:break-word"><h1 style="font-size:28px;line-height:1.2;margin:0 0 16px;color:'+ink+'">Ciclo de produção concluído</h1><p style="font-size:16px;line-height:1.65;margin:0 0 20px">'+title+'</p>'
            report += '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid '+ink+';border-collapse:collapse"><tr><td width="50%" bgcolor="'+mint+'" style="padding:14px;border-right:1px solid '+ink+'"><strong style="font-size:24px">'+str(len(works))+'/'+str(len(works))+'</strong><br>Operações</td><td width="50%" bgcolor="'+cyan+'" style="padding:14px"><strong style="font-size:24px">'+str(len(checks))+'/'+str(len(checks))+'</strong><br>Controlos de qualidade</td></tr></table>'
            report += '<p style="font-size:14px;line-height:1.7;margin:20px 0"><strong>Ordem:</strong> '+str(mo.id)+' · <strong>Missão:</strong> '+suffix+'<br><strong>Produto:</strong> '+product+' · <strong>Quantidade:</strong> '+str(mo.product_qty)+'<br><strong>Conclusão (UTC):</strong> '+str(mo.date_finished)+'</p><h2 style="font-size:18px;margin:24px 0 10px">Operações concluídas</h2><ul style="padding-left:20px;line-height:1.7">'
            for work in works.sorted('sequence'):
                report += '<li>'+str(work.name or '').replace('&','&amp;').replace('<','&lt;').replace('>','&gt;')+' — concluída</li>'
            report += '</ul><p style="font-size:13px;line-height:1.65;padding:14px;border-left:4px solid '+cyan+';background:'+paper+'">Conclusão nativa MRP; não implica publicação curricular, revisão integral de conteúdos ou aprendizagem demonstrada.</p>'
            report += '<table role="presentation" cellspacing="0" cellpadding="0" style="margin:22px 0"><tr><td bgcolor="'+sun+'" style="border:2px solid '+ink+';border-radius:4px"><a href="'+order_url+'" style="display:inline-block;padding:14px 18px;color:'+ink+';font-size:16px;font-weight:700;text-decoration:none">Consultar ordem de fabrico</a></td></tr></table><p style="font-size:14px;margin:0 0 24px"><a href="'+task_url+'" style="color:'+ink+';text-decoration:underline">Consultar missão</a></p>'
            if mo.x_studio_kf_backend:
                trace = str(mo.x_studio_kf_backend)[:10000].replace('&','&amp;').replace('<','&lt;').replace('>','&gt;')
                report += '<h2 style="font-size:18px;margin:24px 0 8px">Última observação do backend</h2><p style="font-size:12px">UTC: '+str(mo.x_studio_kf_observed_at or 'não disponível')+'</p><div style="font-family:Consolas,monospace;font-size:12px;line-height:1.6;overflow-wrap:anywhere;word-break:break-word;padding:12px;background:'+paper+';border:1px solid #d4dce3">'+trace.replace('\n','<br>')+'</div>'
            report += '</td></tr><tr><td><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>'
            for color in [sun,cyan,mint,'#ffad33','#ff70a7','#ff8a7a']:
                report += '<td bgcolor="'+color+'" height="8" style="font-size:0;line-height:8px">&nbsp;</td>'
            report += '</tr></table></td></tr><tr><td bgcolor="'+ink+'" style="padding:24px;color:#ffffff"><p style="margin:0 0 14px;color:'+sun+';font-size:18px;font-weight:700">O conhecimento liga-nos.</p><p style="font-size:12px;line-height:1.7;margin:0 0 16px">Relatório automático da Knowledge Factory. Destinado à supervisão operacional.</p><p style="font-size:12px;line-height:1.7;margin:0"><a href="https://facodi.com" style="color:#ffffff;text-decoration:underline">facodi.com</a> · Faculdade Comunitária Digital</p></td></tr></table></td></tr></table>'
            mail = Mail.create({'subject':subject,'body_html':report,'email_to':recipient,'email_from':sender,'auto_delete':False})
            mo.with_context(tracking_disable=True).write({'x_studio_kf_report_mail_id':mail.id})
