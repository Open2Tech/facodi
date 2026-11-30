import {beforeEach,describe,expect,it,vi} from 'vitest';
import {fireEvent,screen,within,waitFor} from '@testing-library/react';
import {renderWithProviders} from '@/shared/test/renderWithProviders';
import i18n from '@/i18n/config';
import {LabChallenges} from './LabChallenges';

const mock=vi.hoisted(()=>({
  rows:[] as {model_kind:string;challenge_id:string;completed_at:string}[],
  sessionId:'learner-a',
  token:'test-token-a',
  failSave:false,
  select:vi.fn(),
  upsert:vi.fn(),
  remove:vi.fn(),
  auth:vi.fn(),
  headers:vi.fn(),
}));
vi.mock('@/shared/api/supabase/supabaseClient',()=>({
  supabase:{
    auth:{getSession:mock.auth},
    from:()=>({
      select:mock.select,
      upsert:mock.upsert,
      delete:mock.remove,
    }),
  },
}));
beforeEach(async()=>{
  await i18n.changeLanguage('en');
  vi.clearAllMocks();
  mock.rows=[];mock.sessionId='learner-a';mock.token='test-token-a';mock.failSave=false;
  mock.auth.mockImplementation(async()=>({data:{session:{user:{id:mock.sessionId,is_anonymous:false},access_token:mock.token}},error:null}));
  mock.select.mockImplementation(()=>({eq:()=>({setHeader:(name:string,value:string)=>{
    mock.headers(name,value);
    return {abortSignal:async()=>({data:[...mock.rows],error:null})};
  }})}));
  mock.upsert.mockImplementation((row:{model_kind:string;challenge_id:string})=>({setHeader:async(name:string,value:string)=>{
    mock.headers(name,value);
    if(mock.failSave)return {error:{message:'Offline',code:'NETWORK'}};
    if(!mock.rows.some(item=>item.model_kind===row.model_kind&&item.challenge_id===row.challenge_id))mock.rows.push({...row,completed_at:'2026-11-30T00:00:00Z'});
    return {error:null};
  }}));
  mock.remove.mockImplementation(()=>{
    const filters:Record<string,string>={};
    const request={eq:(column:string,value:string)=>{filters[column]=value;return request;},setHeader:async(name:string,value:string)=>{
      mock.headers(name,value);
      if(filters.user_id===mock.sessionId)mock.rows=mock.rows.filter(row=>row.model_kind!==filters.model_kind||row.challenge_id!==filters.challenge_id);
      return {error:null};
    }};
    return request;
  });
});
describe('LabChallenges',()=>{
  it('checks answers, offers hints, permits retry and resets',()=>{
    renderWithProviders(<LabChallenges kind="search_algorithms"/>);
    const question=screen.getAllByRole('group')[0];
    const check=within(question).getByRole('button',{name:'Check answer'});
    expect(check).toBeDisabled();
    fireEvent.click(within(question).getByRole('radio',{name:'8'}));
    fireEvent.click(check);
    expect(within(question).getByRole('status')).toHaveTextContent('Try again.');
    fireEvent.click(within(question).getByRole('radio',{name:'4'}));
    fireEvent.click(check);
    expect(within(question).getByRole('status')).toHaveTextContent('Correct!');
    expect(screen.getByText('1 of 2 challenges correct')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:'Reset challenges'}));
    expect(screen.getByText('0 of 2 challenges correct')).toBeInTheDocument();
    expect(check).toBeDisabled();
  });
  it('renders a scientific challenge for mathematics',()=>{
    renderWithProviders(<LabChallenges kind="quadratic"/>);
    expect(screen.getByText('0 of 1 challenges correct')).toBeInTheDocument();
    expect(screen.getAllByRole('radio')).toHaveLength(3);
  });
});

describe('private challenge milestones',()=>{
  it('does not request or save progress as a guest',()=>{
    renderWithProviders(<LabChallenges kind="first_law"/>);
    fireEvent.click(screen.getByRole('radio',{name:'400 J'}));
    fireEvent.click(screen.getByRole('button',{name:'Check answer'}));
    expect(screen.queryByRole('button',{name:'Save completion'})).not.toBeInTheDocument();
    expect(mock.select).not.toHaveBeenCalled();
    expect(mock.auth).not.toHaveBeenCalled();
    expect(mock.upsert).not.toHaveBeenCalled();
  });
  it('saves explicitly, keeps saved completion when resetting local practice, and removes it',async()=>{
    renderWithProviders(<LabChallenges kind="first_law" userId="learner-a"/>);
    await screen.findByText('0 of 1 challenges saved');
    fireEvent.click(screen.getByRole('radio',{name:'400 J'}));
    fireEvent.click(screen.getByRole('button',{name:'Check answer'}));
    expect(mock.upsert).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button',{name:'Save completion'}));
    await screen.findByText('1 of 1 challenges saved');
    expect(mock.upsert).toHaveBeenCalledWith({model_kind:'first_law',challenge_id:'energyChange'},{onConflict:'user_id,model_kind,challenge_id',ignoreDuplicates:true});
    expect(mock.headers).toHaveBeenCalledWith('Authorization','Bearer test-token-a');
    fireEvent.click(screen.getByRole('button',{name:'Reset challenges'}));
    expect(screen.getByText('Completion saved')).toBeInTheDocument();
    expect(screen.getByText('0 of 1 challenges correct')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:'Remove saved completion'}));
    await screen.findByText('0 of 1 challenges saved');
    expect(screen.queryByText('Completion saved')).not.toBeInTheDocument();
  });
  it('shows retryable errors and rejects a changed account before sending a write',async()=>{
    renderWithProviders(<LabChallenges kind="first_law" userId="learner-a"/>);
    await screen.findByText('0 of 1 challenges saved');
    fireEvent.click(screen.getByRole('radio',{name:'400 J'}));
    fireEvent.click(screen.getByRole('button',{name:'Check answer'}));
    mock.failSave=true;
    fireEvent.click(screen.getByRole('button',{name:'Save completion'}));
    await screen.findByText('Could not update saved progress. Try again.');
    expect(screen.getByText('0 of 1 challenges saved')).toBeInTheDocument();
    mock.failSave=false;mock.sessionId='learner-b';mock.token='test-token-b';
    fireEvent.click(screen.getByRole('button',{name:'Save completion'}));
    await waitFor(()=>expect(screen.getByRole('button',{name:'Save completion'})).not.toBeDisabled());
    expect(mock.upsert).toHaveBeenCalledTimes(1);
    expect(mock.headers).not.toHaveBeenCalledWith('Authorization','Bearer test-token-b');
  });
});
