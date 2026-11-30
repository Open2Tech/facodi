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
