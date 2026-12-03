# KF-EXTERNAL-MAINTENANCE-INTAKE-v1: one automatic triage admission per UTC day; two active open tasks.
external_plan = payload.get('kf_demand_plan', {})
if isinstance(external_plan,dict) and external_plan.get('contract')=='curricular_demand_plan.v1' and external_plan.get('scope')=='catalog_observation_only':
    external_intake = external_plan.get('external_maintenance')
    if isinstance(external_intake,dict) and external_intake.get('contract')=='external_maintenance_intake.v1' and external_intake.get('scope')=='native_triage_only':
        external_items = external_intake.get('items')
        if isinstance(external_items,list) and len(external_items)<=6 and env['ir.config_parameter'].sudo().get_param('facodi.kf.production.enabled','False').lower() in ['true','1','yes']:
            external_task = env['project.task'].with_context(active_test=False)
            external_domain = [('project_id','=',1),('company_id','=',1),('name','=like','KF · Manutenção externa · %')]
            external_today = str(datetime.datetime.utcnow().date())
            external_open = external_task.search_count(external_domain+[('active','=',True),('stage_id','in',[15,16,17,18,19,21])])
            external_daily = external_task.search_count(external_domain+[('description','ilike','KF-EXTERNAL-AUTO-v1:'),('create_date','>=',external_today+' 00:00:00')])
            external_admitted = 0
            if external_open<2 and external_daily<1:
                for external_item in external_items:
                    if not isinstance(external_item,dict) or external_item.get('publication_authorized') is not False or external_item.get('demand_resolved') is not False:
                        continue
                    external_subject,external_version,external_incident,external_check,external_title,external_url,external_status,external_checked,external_units,external_courses = [external_item.get(k) for k in ['subject_id','source_version','incident_key','check_id','title','source_url','check_status','checked_at','affected_units','affected_courses']]
                    if not all(isinstance(v,str) and len(v)==36 and v[8]=='-' and v[13]=='-' and v[18]=='-' and v[23]=='-' and len(v.replace('-',''))==32 and all(c in '0123456789abcdef' for c in v.replace('-','')) for v in [external_subject,external_check]):
                        continue
                    if not all(isinstance(v,str) and len(v)==64 and all(c in '0123456789abcdef' for c in v) for v in [external_version,external_incident]):
                        continue
                    if not isinstance(external_title,str) or not 1<=len(external_title)<=250 or any(c in '<>' for c in external_title) or not isinstance(external_url,str) or not external_url.startswith('https://') or not 9<=len(external_url)<=1000 or any(c in '<>' or c.isspace() for c in external_url):
                        continue
                    if external_status not in ['requires_review','timeout_inconclusive','source_changed'] or not isinstance(external_checked,str) or not 10<=len(external_checked)<=40 or any(c not in '0123456789-:+.TZ ' for c in external_checked):
                        continue
                    if not all(isinstance(v,int) and not isinstance(v,bool) and 1<=v<=100000 for v in [external_units,external_courses]):
                        continue
                    external_marker = 'KF-EXTERNAL-INCIDENT-v1: '+external_incident
                    if external_task.search_count(external_domain+[('description','ilike',external_marker)]):
                        continue
                    external_desc = '<h2>Manutenção de referência externa — piloto v1</h2><p>'+external_marker+'</p><p>KF-EXTERNAL-SUBJECT-v1: '+external_subject+'</p><p>KF-EXTERNAL-SOURCE-VERSION-v1: '+external_version+'</p><p>KF-EXTERNAL-AUTO-v1: '+external_incident+'</p><p>Observação: '+external_check+' · '+external_checked+' · '+external_status+'</p><p>Fonte: '+external_url.replace('&','&amp;')+'</p><p>Impacto: '+str(external_units)+' UCs, '+str(external_courses)+' cursos.</p><p>Conferir identidade da fonte oficial e edição; distinguir acesso bloqueado, timeout e alteração. Registar evidência da URL atual em external_url_checks. Só uma observação browser_landing_page com direct_access_confirmed=true e page_resolved confirma recuperação do URL atual. Não substituir nem despublicar sem validação.</p><p>Triagem operacional. Não é recuperação confirmada, aprovação pedagógica ou ordem MRP.</p>'
                    external_task.with_context(tracking_disable=True,mail_create_nosubscribe=True).create({'name':'KF · Manutenção externa · '+external_title,'project_id':1,'company_id':1,'stage_id':15,'priority':'1','description':external_desc})
                    external_admitted += 1
                    break
            body += '<p>ATLAS · Manutenção externa: '+str(len(external_items))+' demandas elegíveis · '+str(external_admitted)+' admissões automáticas nesta execução · '+str(external_open)+' abertas antes da execução. Limites: duas abertas e uma automática/dia UTC. Sem aprovação de fonte.</p>'
