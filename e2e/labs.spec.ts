import {expect,test} from '@playwright/test';

test.beforeEach(async ({page})=>{
  await page.addInitScript(()=>localStorage.setItem('i18nextLng','en'));
  await page.route('**/rest/v1/**',route=>route.fulfill({json:[],headers:{'content-range':'0-0/0','access-control-expose-headers':'content-range'}}));
});

for (const width of [375,1440]) {
  test('laboratories support direct links and interaction at '+width+'px',async ({page})=>{
    await page.setViewportSize({width,height:900});
    await page.goto('/labs?model=derivative');
    await expect(page.getByRole('heading',{name:'FACODI Labs — Interactive laboratories'})).toBeVisible();
    const experiment=page.getByRole('region',{name:'Experiment area'});
    const step=experiment.getByRole('slider',{name:'Step h'});
    await expect(step).toHaveValue('0.5');
    await step.focus();
    await step.press('Home');
    await expect(step).toHaveValue('0.05');
    await expect(experiment.getByText('Approximation: 2.05',{exact:true})).toBeVisible();
    await page.getByRole('button',{name:'Euler method',exact:true}).click();
    await expect(page).toHaveURL(/model=euler/);
    await expect(experiment.getByRole('slider',{name:'Number of subdivisions'})).toBeVisible();
    await expect(experiment).toBeFocused();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
    await page.reload();
    await expect(experiment.getByRole('slider',{name:'Number of subdivisions'})).toBeVisible();
  });
}
test('invalid model is not executed',async ({page})=>{
  await page.goto('/labs?model=constructor');
  const experiment=page.getByRole('region',{name:'Experiment area'});
  await expect(experiment.getByText('Select a model to start exploring.')).toBeVisible();
  await expect(experiment.getByRole('slider')).toHaveCount(0);
});

test('first law handles signed heat and work in a closed system',async ({page})=>{
  await page.goto('/labs?model=first_law');
  const experiment=page.getByRole('region',{name:'Experiment area'});
  await expect(experiment.getByText('ΔU = +200 J',{exact:true})).toBeVisible();
  const heat=experiment.getByRole('slider',{name:'Heat received Q (J)'});
  await heat.focus();
  await heat.press('Home');
  await expect(experiment.getByText('ΔU = -1,100 J',{exact:true})).toBeVisible();
  const work=experiment.getByRole('slider',{name:'Work performed W (J)'});
  await work.focus();
  await work.press('Home');
  await expect(experiment.getByText('ΔU = 0 J',{exact:true})).toBeVisible();
});

test('descriptive statistics explores sensitivity to extreme observations',async ({page})=>{
  await page.goto('/labs?model=descriptive_stats');
  const experiment=page.getByRole('region',{name:'Experiment area'});
  const last=experiment.getByRole('slider',{name:'Observation 5'});
  await last.focus();
  await last.press('End');
  await expect(experiment.getByText('Mean',{exact:true}).locator('..').locator('dd')).toHaveText('40');
  await expect(experiment.getByText('Median',{exact:true}).locator('..').locator('dd')).toHaveText('30');
  await experiment.getByRole('button',{name:'Reset observations'}).click();
  await expect(last).toHaveValue('50');
});

test('ideal gas shows inverse pressure-volume relation',async ({page})=>{
  await page.goto('/labs?model=ideal_gas');
  const experiment=page.getByRole('region',{name:'Experiment area'});
  await expect(experiment.locator('dd')).toHaveText('124.72 kPa');
  const volume=experiment.getByRole('slider',{name:'Volume (L)'});
  await volume.focus();
  await volume.press('End');
  await expect(experiment.locator('dd')).toHaveText('49.89 kPa');
});

test('market model distinguishes shortage and surplus',async ({page})=>{
  await page.goto('/labs?model=market_equilibrium');
  const experiment=page.getByRole('region',{name:'Experiment area'});
  const price=experiment.getByRole('slider',{name:'Market price (P)'});
  await expect(experiment.getByText('Equilibrium',{exact:true})).toBeVisible();
  await price.focus();
  await price.press('Home');
  await expect(experiment.getByText('Excess demand: 100',{exact:true})).toBeVisible();
  await price.press('End');
  await expect(experiment.getByText('Excess supply: 100',{exact:true})).toBeVisible();
});

test('multiple editorial labs are switchable within a sequence without losing lesson context',async ({page})=>{
  await page.setViewportSize({width:375,height:900});
  const slug='thermodynamics-fixture';
  const id='00000000-0000-4000-8000-000000000001';
  const videoId='00000000-0000-4000-8000-000000000002';
  const model=(kind:string)=>({version:1,kind});
  await page.route('**/rest/v1/rpc/get_public_editorial_playlist_v3',route=>route.fulfill({json:[{
    playlist_id:id,playlist_slug:slug,playlist_title:'Thermodynamics fixture',playlist_description:'Test fixture',language:'en',verified_metadata_count:0,companion_guide:null,
    items:[{video_id:videoId,title:'Energy lesson',position:1,slug:null,activity:null,youtube_id:null}],curricular_units:[],
  }]}));
  await page.route('**/rest/v1/learning_objects*',route=>{
    const params=new URL(route.request().url()).searchParams;
    return route.fulfill({json:params.get('slug')==='eq.'+slug?{
      id,slug,title:'Thermodynamics fixture',description:'Test fixture',object_type:'playlist',language:'en',published:true,status:'active',metadata:{
        playlist_type:'facodi_owned_editorial_sequence',simulator_v1:model('first_law'),simulators_v1:[model('ideal_gas'),model('first_law'),model('constructor')],
      },
    }:[],headers:{'content-range':'0-0/1','access-control-expose-headers':'content-range'}});
  });
  await page.goto('/sequences/'+slug+'?v='+videoId);
  const section=page.getByRole('region',{name:'Laboratories in this sequence'});
  const selector=section.getByRole('combobox',{name:'Choose a laboratory'});
  await expect(selector).toHaveValue('first_law');
  await expect(selector.locator('option')).toHaveCount(2);
  const heat=section.getByRole('slider',{name:'Heat received Q (J)'});
  await heat.focus();
  await heat.press('End');
  await expect(heat).toHaveValue('1000');
  await selector.selectOption('ideal_gas');
  await expect(section.getByRole('slider',{name:'Volume (L)'})).toBeVisible();
  await expect(heat).toHaveCount(0);
  await selector.selectOption('first_law');
  await expect(heat).toHaveValue('300');
  await expect(page).toHaveURL(new RegExp('v='+videoId));
  await expect(page.getByRole('heading',{name:'Energy lesson',exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
});

test('search strategies compare probes on a sorted vector',async ({page})=>{
  await page.setViewportSize({width:375,height:900});
  await page.goto('/labs?model=search_algorithms');
  const experiment=page.getByRole('region',{name:'Experiment area'});
  const step=experiment.getByRole('slider',{name:'Step'});
  await step.focus();
  await step.press('End');
  await expect(experiment.getByTestId('linear-comparisons')).toHaveText('8');
  await expect(experiment.getByTestId('binary-comparisons')).toHaveText('4');
  await expect(experiment.getByText('Found at index 7',{exact:true})).toHaveCount(2);
  const target=experiment.getByRole('slider',{name:'Search target'});
  await target.focus();
  await target.press('Home');
  await expect(step).toHaveValue('0');
  await step.focus();
  await step.press('End');
  await expect(experiment.getByText('Not found',{exact:true})).toHaveCount(2);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
});
test('bubble sort displays final array and operation counts',async ({page})=>{
  await page.goto('/labs?model=bubble_sort');
  const experiment=page.getByRole('region',{name:'Experiment area'});
  await experiment.getByRole('combobox',{name:'Input dataset'}).selectOption('reversed');
  const step=experiment.getByRole('slider',{name:'Step'});
  await step.focus();
  await step.press('End');
  await expect(experiment.getByTestId('sort-comparisons')).toHaveText('15');
  await expect(experiment.getByTestId('sort-swaps')).toHaveText('15');
  await expect(experiment.getByText('[1, 2, 3, 4, 5, 6]',{exact:true})).toBeVisible();
});

test('sort comparison shows equal swaps but different comparisons on nearly sorted input',async ({page})=>{
  await page.setViewportSize({width:375,height:900});
  await page.goto('/labs?model=sort_comparison');
  const experiment=page.getByRole('region',{name:'Experiment area'});
  const step=experiment.getByRole('slider',{name:'Step'});
  await step.focus();
  await step.press('End');
  await expect(experiment.getByTestId('bubble-comparisons')).toHaveText('9');
  await expect(experiment.getByTestId('insertion-comparisons')).toHaveText('5');
  await expect(experiment.getByTestId('bubble-swaps')).toHaveText('1');
  await expect(experiment.getByTestId('insertion-swaps')).toHaveText('1');
  await expect(experiment.getByText('[1, 2, 3, 4, 5, 6]',{exact:true})).toHaveCount(2);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
});

test('formative challenges give feedback, allow retry and reset on model change',async ({page})=>{
  await page.setViewportSize({width:375,height:900});
  await page.goto('/labs?model=search_algorithms');
  const challenges=page.getByRole('region',{name:'Lab challenges'});
  const first=challenges.getByRole('group').first();
  const check=first.getByRole('button',{name:'Check answer'});
  await expect(check).toBeDisabled();
  await first.getByRole('radio',{name:'8',exact:true}).check();
  await check.click();
  await expect(first.getByRole('status')).toContainText('Try again.');
  await first.getByRole('radio',{name:'4',exact:true}).check();
  await check.click();
  await expect(challenges.getByText('1 of 2 challenges correct',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Bubble sort',exact:true}).click();
  await expect(challenges.getByText('0 of 2 challenges correct',{exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
});

test('scientific challenge verifies first law using signed work',async ({page})=>{
  await page.setViewportSize({width:375,height:900});
  await page.goto('/labs?model=first_law');
  const experiment=page.getByRole('region',{name:'Experiment area'});
  const work=experiment.getByRole('slider',{name:'Work performed W (J)'});
  await work.focus();
  for(let i=0;i<4;i++)await work.press('ArrowLeft');
  await expect(experiment.getByText('ΔU = +400 J',{exact:true})).toBeVisible();
  const challenges=experiment.getByRole('region',{name:'Lab challenges'});
  await challenges.getByRole('radio',{name:'400 J',exact:true}).check();
  await challenges.getByRole('button',{name:'Check answer'}).click();
  await expect(challenges.getByText('1 of 1 challenges correct',{exact:true})).toBeVisible();
  await expect(challenges.getByRole('status')).toContainText('Correct!');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
});

test('break-even distinguishes profit, equilibrium and nonpositive contribution',async ({page})=>{
  await page.setViewportSize({width:375,height:900});
  await page.goto('/labs?model=break_even');
  const experiment=page.getByRole('region',{name:'Experiment area'});
  const value=(label:string)=>experiment.getByText(label,{exact:true}).locator('..').locator('dd');
  await expect(value('Theoretical break-even quantity')).toHaveText('60');
  await expect(value('Operating profit')).toHaveText('€200');
  const volume=experiment.getByRole('slider',{name:'Sales volume (units)'});
  await volume.focus();
  await volume.press('ArrowLeft');
  await volume.press('ArrowLeft');
  await expect(value('Operating profit')).toHaveText('€0');
  const price=experiment.getByRole('slider',{name:'Unit price (€)'});
  await price.focus();
  await price.press('ArrowLeft');
  await price.press('ArrowLeft');
  await expect(value('Theoretical break-even quantity')).toHaveText('No break-even: nonpositive unit margin');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
});

test('laboratory search and discipline filters preserve the current experiment',async ({page})=>{
  await page.setViewportSize({width:375,height:900});
  await page.goto('/labs?model=break_even');
  const nav=page.getByRole('navigation',{name:'Choose a laboratory'});
  const experiment=page.getByRole('region',{name:'Experiment area'});
  const search=nav.getByRole('searchbox',{name:'Search laboratories'});
  const area=nav.getByRole('combobox',{name:'Discipline'});
  const volume=experiment.getByRole('slider',{name:'Sales volume (units)'});
  await volume.focus();
  await volume.press('ArrowLeft');
  const chosen=await volume.inputValue();
  await area.selectOption('computing');
  await expect(nav.getByText('3 of 21 laboratories',{exact:true})).toBeVisible();
  await expect(nav.getByRole('button',{name:'Bubble sort',exact:true})).toBeVisible();
  await expect(volume).toHaveValue(chosen);
  await search.fill('binary search');
  await expect(nav.getByText('1 of 21 laboratories',{exact:true})).toBeVisible();
  await expect(nav.getByRole('button',{name:'Linear and binary search',exact:true})).toBeVisible();
  await search.fill('unmatched term xyz');
  await expect(nav.getByText('No laboratories match. Try different terms or clear the filters.')).toBeVisible();
  await expect(volume).toHaveValue(chosen);
  await nav.getByRole('button',{name:'Clear filters'}).click();
  await expect(nav.getByText('21 of 21 laboratories',{exact:true})).toBeVisible();
  await expect(area).toHaveValue('all');
  await expect(page).toHaveURL(/model=break_even/);
  await expect(volume).toHaveValue(chosen);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
});

test('signed-in learner saves, reloads and removes a voluntary challenge milestone',async ({page})=>{
  await page.setViewportSize({width:375,height:900});
  const now=Math.floor(Date.now()/1000);
  const user={id:'11111111-1111-4111-8111-111111111111',email:'learner@example.test',aud:'authenticated',role:'authenticated',created_at:'2026-01-01T00:00:00Z',app_metadata:{},user_metadata:{full_name:'Test Learner'},identities:[],is_anonymous:false};
  const claims={sub:user.id,aud:'authenticated',role:'authenticated',exp:now+3600,iat:now,app_metadata:{}};
  const token=Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url')+'.'+Buffer.from(JSON.stringify(claims)).toString('base64url')+'.test-signature';
  const session={access_token:token,refresh_token:'test-refresh-token',token_type:'bearer',expires_in:3600,expires_at:now+3600,user};
  await page.route('**/auth/v1/**',route=>{
    const path=new URL(route.request().url()).pathname;
    return route.fulfill({json:path.endsWith('/user')?user:path.endsWith('/logout')?{}:session});
  });
  const rows:{model_kind:string;challenge_id:string;completed_at:string}[]=[];
  let reads=0,writes=0,removals=0,failNext=true;
  await page.route('**/rest/v1/lab_challenge_progress*',async route=>{
    const request=route.request();
    expect(request.headers().authorization).toBe('Bearer '+token);
    const params=new URL(request.url()).searchParams;
    if(request.method()==='GET'){
      reads++;
      expect(request.headers()['accept-profile']).toBe('facodi');
      expect(params.get('user_id')).toBe('eq.'+user.id);
      return route.fulfill({json:rows});
    }
    expect(request.headers()['content-profile']).toBe('facodi');
    if(request.method()==='POST'){
      writes++;
      expect(request.postDataJSON()).toEqual({model_kind:'first_law',challenge_id:'energyChange'});
      expect(params.get('on_conflict')).toBe('user_id,model_kind,challenge_id');
      expect(request.headers().prefer).toContain('resolution=ignore-duplicates');
      if(failNext){failNext=false;return route.fulfill({status:503,json:{message:'Test temporary outage',code:'TEST'}});}
      if(!rows.length)rows.push({model_kind:'first_law',challenge_id:'energyChange',completed_at:'2026-11-30T12:00:00Z'});
      return route.fulfill({status:201,body:''});
    }
    if(request.method()==='DELETE'){
      removals++;
      expect(params.get('user_id')).toBe('eq.'+user.id);
      expect(params.get('model_kind')).toBe('eq.first_law');
      expect(params.get('challenge_id')).toBe('eq.energyChange');
      rows.length=0;
      return route.fulfill({status:204,body:''});
    }
    throw new Error('Unexpected progress request '+request.method());
  });
  const destination='/labs?model=first_law';
  const challenges=page.getByRole('region',{name:'Lab challenges'});
  await page.goto(destination);
  await challenges.getByRole('radio',{name:'400 J',exact:true}).check();
  await challenges.getByRole('button',{name:'Check answer'}).click();
  await expect(challenges.getByText('1 of 1 challenges correct')).toBeVisible();
  await expect(challenges.getByRole('button',{name:'Save completion'})).toHaveCount(0);
  expect(reads).toBe(0);
  expect(writes).toBe(0);

  await challenges.getByRole('link',{name:'Sign in to save progress'}).click();
  await expect(page).toHaveURL('/login?next='+encodeURIComponent(destination));
  await page.getByLabel('Email',{exact:true}).fill('learner@example.test');
  await page.getByLabel('Password',{exact:true}).fill('test-password-123');
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await expect(page).toHaveURL(destination);
  await expect(challenges.getByText('0 of 1 challenges saved')).toBeVisible();
  await challenges.getByRole('radio',{name:'400 J',exact:true}).check();
  await challenges.getByRole('button',{name:'Check answer'}).click();
  expect(writes).toBe(0);
  const save=challenges.getByRole('button',{name:'Save completion'});
  await save.click();
  await expect(challenges.getByText('Could not update saved progress. Try again.')).toBeVisible();
  await expect(challenges.getByText('0 of 1 challenges saved')).toBeVisible();
  await save.click();
  await expect(challenges.getByText('1 of 1 challenges saved')).toBeVisible();
  expect(writes).toBe(2);
  await page.reload();
  await expect(challenges.getByText('Completion saved',{exact:true})).toBeVisible();
  await expect(challenges.getByText('0 of 1 challenges correct')).toBeVisible();
  await page.goto('/dashboard');
  const overview=page.getByRole('region',{name:'Laboratory progress'});
  await expect(overview.getByText('1 of 24 challenges saved')).toBeVisible();
  await expect(overview.getByText('1 of 21 laboratories completed')).toBeVisible();
  await overview.locator('a[href="/labs?model=first_law"]').click();
  await expect(challenges.getByText('1 of 1 challenges saved')).toBeVisible();
  await challenges.getByRole('button',{name:'Remove saved completion'}).click();
  await expect(challenges.getByText('0 of 1 challenges saved')).toBeVisible();
  expect(removals).toBe(1);
  expect(rows).toEqual([]);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
});


test('formula library uses published references and native MathML at phone width', async ({page}) => {
  await page.setViewportSize({width:375,height:900});
  const formula = {id:'square',title:'Square power',category:'Algebra',latex:'x^2',notes:'Exponent two'};
  const second = {id:'sum',title:'Sum rule',category:'Calculus',latex:'a+b',notes:'Addition'};
  const physics = {id:'energy',title:'Kinetic energy',category:'Mechanics',latex:'E=mv^2/2',notes:'Motion'};
  await page.route('**/rest/v1/learning_objects*',route=>{
    const request=route.request();
    const params=new URL(request.url()).searchParams;
    if(params.get('metadata->>resource_kind')!=='eq.formula_reference') return route.fulfill({json:[]});
    expect(request.headers()['accept-profile']).toBe('facodi');
    expect(params.get('published')).toBe('eq.true');
    expect(params.get('object_type')).toBe('eq.module');
    return route.fulfill({json:[{id:'00000000-0000-4000-8000-000000000003',slug:'formula-fixture',title:'Mathematics fixture',description:'Public reference',language:'en',metadata:{resource_kind:'formula_reference',formulas:[formula,second]}},{id:'00000000-0000-4000-8000-000000000004',slug:'physics-fixture',title:'Physics fixture',description:'Public reference',language:'en',metadata:{resource_kind:'formula_reference',formulas:[physics]}}],headers:{'content-range':'0-1/2','access-control-expose-headers':'content-range'}});
  });
  await page.route('**/lab-formulas-mathml.json',route=>route.fulfill({json:{version:1,entries:[{latex:'x^2',mathml:'<math xmlns="http://www.w3.org/1998/Math/MathML"><msup><mi>x</mi><mn>2</mn></msup></math>'}]}}));
  await page.goto('/labs/formulas?reference=formula-fixture');
  await expect(page.getByRole('heading',{name:'Formula reference',level:1})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Square power'})).toBeVisible();
  await expect(page.locator('math msup')).toBeVisible();
  await expect(page.getByRole('heading',{name:'Sum rule'})).toBeVisible();
  await expect(page.locator('[data-formula-rendering="fallback"]')).toHaveText('a+b');
  await page.getByRole('searchbox',{name:'Search formulas'}).fill('square');
  await expect(page.getByRole('heading',{name:'Sum rule'})).toHaveCount(0);
  await page.getByRole('button',{name:'Clear filters'}).click();
  await expect(page.getByRole('searchbox',{name:'Search formulas'})).toHaveValue('');
  await expect(page.getByRole('heading',{name:'Square power'})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Sum rule'})).toBeVisible();
  await page.getByRole('combobox',{name:'Category'}).selectOption('Calculus');
  await expect(page.getByRole('heading',{name:'Square power'})).toHaveCount(0);
  await expect(page.getByRole('heading',{name:'Sum rule'})).toBeVisible();
  await expect(page.getByRole('link',{name:'Open module and curricular context'})).toHaveAttribute('href','/modules/formula-fixture');
  await page.getByRole('searchbox',{name:'Search all references'}).fill('physics motion');
  await expect(page.getByRole('heading',{name:'Kinetic energy'})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Square power'})).toHaveCount(0);
  await expect(page.getByRole('link',{name:'Open module and curricular context'})).toHaveAttribute('href','/modules/physics-fixture');
  await page.getByRole('searchbox',{name:'Search all references'}).fill('no such formula');
  await expect(page.getByRole('heading',{name:'Kinetic energy'})).toHaveCount(0);
  await page.getByRole('searchbox',{name:'Search all references'}).clear();
  await expect(page.getByRole('heading',{name:'Square power'})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
});
