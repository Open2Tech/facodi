import { render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import KnowledgeFactoryDashboard from './KnowledgeFactoryDashboard';

const { rpc } = vi.hoisted(()=>({rpc:vi.fn()}));
vi.mock('@/features/auth/useAuth',()=>({useAuth:()=>({user:{id:'test-editor'},role:'editor'})}));
vi.mock('@/shared/api/supabase/supabaseClient',()=>({supabase:{rpc}}));

describe('Knowledge Factory operations dashboard',()=>{
 it('loads real-contract data through RPC and opens catalog and history controls',async()=>{
   rpc.mockImplementation(async (_name:string,args:{p_days:number})=>({error:null,data:{
     contract:'kf_dashboard.v1',generated_at:'2026-11-28T12:00:00Z',days:args.p_days,
     ops:{cron_runs:10,cron_successes:9,cron_failures:1,cron_duration_avg_ms:100,curation_pending_review:1,curation_pending_authorization:0,curation_authorized_waiting:0,curation_applied:0,curation_rejected:0,curation_oldest_pending_hours:2,av_admitted_jobs:0,av_partial:0,av_running:0,av_not_attempted:0,av_other:0},
     reviews:{attempts_today:0,daily_limit:3,running:0,failed:0,assessed:0,strong_grounded:0,partial_or_unmatched:0},
     reuse:{total:0,same_code:0,different_code:0,duplicate_source:0,source_review:0,topic_review:0,units_with_opportunities:0,detailed_summary_pairs:0},
     sources:{desired:0,available:0,not_checked:0,overdue:0,unverified:0,review_required:0,unavailable_response:0},
     daily:[{run_day:'2026-11-28',succeeded:9,failed:1}],schedules:[],
     catalog:{courses:2,units:2,covered:1,with_playlist:1,materials:[]},
     courses:[{course_slug:'one',course_title:'Curso A',total:1,covered:0,with_playlist:0},{course_slug:'two',course_title:'Curso B',total:1,covered:1,with_playlist:1}],
     jobs:[],migrations:[],receipts:[],demand:[],mirror:[],manufacturing:[],
     native_production:{observed_at:'2026-11-28T11:50:00Z',fetched_at:'2026-11-28T11:51:00Z',scope:'odoo_native_non_cancelled_latest_50',orders:[{id:6,state:'progress',operations:5,operations_done:2,checks:5,passed:2,failed:0,next_operation_id:28}]},
   }}));
   const client=new QueryClient({defaultOptions:{queries:{retry:false}}});
   const view=render(<QueryClientProvider client={client}><MemoryRouter><KnowledgeFactoryDashboard/></MemoryRouter></QueryClientProvider>);
   await screen.findByRole('button',{name:/UCs com materiais/});
   expect(rpc).toHaveBeenCalledWith('kf_dashboard_v1',{p_days:7});
   expect(screen.getByRole('tab',{name:'Catálogo'})).toHaveClass('min-h-11','whitespace-normal');
   expect(screen.getByRole('button',{name:'30 dias'})).toHaveClass('min-h-11');
   fireEvent.click(screen.getByRole('button',{name:/UCs com materiais/}));
   expect(await screen.findByRole('link',{name:'Curso A'})).toHaveAttribute('href','/courses/one');
   fireEvent.click(screen.getByRole('button',{name:'Apenas com lacunas'}));
   expect(screen.queryByRole('link',{name:'Curso B'})).not.toBeInTheDocument();
   fireEvent.click(screen.getByRole('button',{name:'30 dias'}));
   await screen.findByRole('link',{name:'Curso A'});
   expect(rpc).toHaveBeenCalledWith('kf_dashboard_v1',{p_days:30});
   fireEvent.mouseDown(screen.getByRole('tab',{name:'Produção'}),{button:0,ctrlKey:false});
   expect(await screen.findByRole('link',{name:'OF · 6'})).toHaveAttribute('href','https://edu-facodi.odoo.com/web#id=6&model=mrp.production&view_type=form');
   expect(screen.getByRole('link',{name:'Próxima operação'})).toHaveAttribute('href','https://edu-facodi.odoo.com/web#id=28&model=mrp.workorder&view_type=form');
   view.unmount();client.clear();
 });
});
