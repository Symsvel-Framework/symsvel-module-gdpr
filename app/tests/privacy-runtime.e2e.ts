import { expect, test } from '@playwright/test';

test.beforeEach(async({page})=>{
  await page.route('**/apiopen/contents/**/key/gdpr.privacy_policy',route=>route.fulfill({status:404,json:{error:{code:'not_found'}}}));
});

test('installed GDPR mounts exactly once and does not create identity before a choice', async ({ page }) => {
  let reads = 0;
  let writes = 0;
  await page.route('**/apiopen/project', route => route.fulfill({ json: { data: { name: 'GDPR CT' } } }));
  await page.route('**/apiopen/gdpr/app/consent/state', route => {
    reads++;
    expect(route.request().method()).toBe('POST');
    expect(route.request().headers()['authorization']).toBeUndefined();
    return route.fulfill({ json: { data: { enabled: true, complete: false, version: null, expires_at: null,
      purposes: [{ subject: 'tracker-example', revision: 1, name: 'Example', purpose: 'Audience',
        description: 'Description', privacy_url: 'https://example.invalid/privacy', decided: false, granted: false }] } } });
  });
  await page.route('**/apiopen/gdpr/app/consent', route => {
    writes++;
    expect(route.request().method()).toBe('PUT');
    expect(route.request().postDataJSON().choices['tracker-example'].granted).toBe(false);
    return route.fulfill({ json: { data: { enabled: true, complete: true, version: '1'.repeat(32),
      expires_at: '2099-01-01T00:00:00Z', credential: 'a'.repeat(64) + '.' + 'b'.repeat(64),
      purposes: [{ subject: 'tracker-example', revision: 1, name: 'Example', purpose: 'Audience',
        description: 'Description', privacy_url: 'https://example.invalid/privacy', decided: true, granted: false }] } } });
  });
  await page.goto('http://localhost:4173/login');
  const refuse = page.getByRole('button', { name: /Tout refuser|Refuse all/ });
  await expect(refuse).toBeVisible();
  await expect(refuse).toHaveCount(1);
  expect(reads).toBe(1);
  expect(writes).toBe(0);
  expect(await page.evaluate(() => localStorage.getItem('symsvel.gdpr.app'))).toBeNull();
  await refuse.click();
  await expect(page.getByRole('button', { name: /Préférences cookies|Cookie preferences/ })).toBeVisible();
  await expect(page.locator('.privacy-footer')).toBeVisible();
  await expect(page.locator('.consent-panel.floating')).toHaveCount(0);
  expect(writes).toBe(1);
  await page.locator('a[href$="/forgot-password"]').click();
  await expect(page.getByRole('button', { name: /Préférences cookies|Cookie preferences/ })).toHaveCount(1);
  expect(reads).toBe(1);
});

// Real tabs share the origin's storage and native lock. An overlapping refusal
// must fence a still-pending acceptance instead of being silently cleared.
test('overlapping choices preserve the newer local blocker until explicit retry', async ({ page, context }) => {
  const scope = 'app';
  const origin = 'http://localhost:4173';
  const credential = 'a'.repeat(64) + '.' + 'b'.repeat(64);
  let version: string | null = null;
  let granted = false;
  let writes = 0;
  let hold = false;
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const state = () => ({ enabled: true, complete: version !== null, version,
    expires_at: version === null ? null : '2099-01-01T00:00:00Z',
    purposes: [{ subject: 'tracker-example', revision: 1, name: 'Example', purpose: 'Audience',
      description: 'Description', privacy_url: 'https://example.invalid/privacy', decided: version !== null, granted }] });
  await context.route('**/apiopen/project', route => route.fulfill({ json: { data: { name: 'GDPR CT' } } }));
  await context.route('**/apiopen/gdpr/' + scope + '/consent/state', route => route.fulfill({ json: { data: state() } }));
  await context.route('**/apiopen/gdpr/' + scope + '/consent', async route => {
    const input = route.request().postDataJSON();
    const existing = route.request().headers()['authorization'] === 'Bearer ' + credential;
    writes++;
    if (hold) await gate;
    granted = input.choices['tracker-example'].granted;
    version = writes.toString(16).padStart(32, '0');
    return route.fulfill({ json: { data: { ...state(), ...(existing ? {} : { credential }) } } });
  });
  const open = async (tab: import('@playwright/test').Page) => {
    await tab.goto(origin + '/login');
  };
  const preferences = (tab: import('@playwright/test').Page) => tab.getByRole('button', { name: /Préférences cookies|Cookie preferences/ });
  const accept = (tab: import('@playwright/test').Page) => tab.getByRole('button', { name: /Tout accepter|Accept all/ });
  const refuse = (tab: import('@playwright/test').Page) => tab.getByRole('button', { name: /Tout refuser|Refuse all/ });
  const blockers = (tab: import('@playwright/test').Page) => tab.evaluate(scope =>
    Object.keys(localStorage).filter(key => key.startsWith('symsvel.gdpr.' + scope + '.blocked')), scope);
  await open(page);
  await accept(page).click();
  await expect(preferences(page)).toBeVisible();
  const other = await context.newPage();
  await open(other);
  await expect(preferences(other)).toBeVisible();
  await preferences(page).click();
  hold = true;
  await accept(page).click();
  try {
    await expect.poll(() => writes).toBe(2);
    await expect(refuse(other)).toBeVisible();
    await refuse(other).click();
    await expect(other.getByRole('alert')).toBeVisible();
    expect(writes).toBe(2);
    expect((await blockers(other)).length).toBeGreaterThanOrEqual(2);
  } finally { hold = false; release(); }
  await expect(page.getByRole('alert')).toBeVisible();
  await expect.poll(async () => (await blockers(other)).length).toBeGreaterThan(0);
  await refuse(other).click();
  await expect.poll(() => writes).toBe(3);
  await expect(preferences(other)).toBeVisible();
  expect(await blockers(other)).toEqual([]);
  expect(granted).toBe(false);
});

test('public privacy page remains available without tracking or account identity', async ({ page }) => {
  let writes = 0;
  await page.route('**/apiopen/project', route => route.fulfill({ json: { data: { name: 'GDPR CT' } } }));
  await page.route('**/apiopen/gdpr/app/consent/state', route => route.fulfill({ json: { data: {
    enabled: true, complete: false, version: null, expires_at: null, purposes: []
  } } }));
  await page.route('**/apiopen/gdpr/app/consent', route => { writes++; return route.abort(); });
  await page.goto('http://localhost:4173/login');
  await page.getByRole('link', { name: /Données personnelles et cookies|Personal data and cookies/ }).click();
  await expect(page).toHaveURL(/\/privacy\/?$/);
  await expect(page.getByRole('heading', { name: /Données personnelles et cookies|Personal data and cookies/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: /Exercer vos droits|Exercise your rights/ })).toBeVisible();
  await expect(page.getByText(/n.a pas encore été configuré|has not been configured/)).toBeVisible();
  await expect(page.getByText(/Aucun traceur facultatif|No optional trackers/)).toBeVisible();
  expect(writes).toBe(0);
  expect(await page.evaluate(() => localStorage.getItem('symsvel.gdpr.app'))).toBeNull();
});


test('privacy page renders the same manager inline and permits withdrawal', async ({ page }) => {
  const scope = 'app';
  const credential = 'a'.repeat(64) + '.' + 'b'.repeat(64);
  let granted = true;
  let reads = 0;
  let writes = 0;
  const state = () => ({ enabled: true, complete: true, version: (writes + 1).toString(16).padStart(32, '0'), expires_at: '2099-01-01T00:00:00Z', purposes: [{ subject: 'tracker-example', revision: 1, name: 'Example', purpose: 'Audience', description: 'Description', privacy_url: 'https://example.invalid/privacy', decided: true, granted }] });
  await page.addInitScript(({ scope, credential }) => localStorage.setItem('symsvel.gdpr.' + scope, credential), { scope, credential });
  await page.route('**/apiopen/project', route => route.fulfill({ json: { data: { name: 'GDPR CT' } } }));
  await page.route('**/apiopen/gdpr/' + scope + '/consent/state', route => { reads++; return route.fulfill({ json: { data: state() } }); });
  await page.route('**/apiopen/gdpr/' + scope + '/consent', route => { writes++; granted = route.request().postDataJSON().choices['tracker-example'].granted; return route.fulfill({ json: { data: state() } }); });
  await page.goto('http://localhost:4173/login');
  await expect(page.getByRole('button', { name: /Préférences cookies|Cookie preferences/ })).toBeVisible();
  await page.getByRole('link', { name: /Données personnelles et cookies|Personal data and cookies/ }).click();
  await expect(page.getByRole('checkbox')).toBeChecked();
  await expect(page.locator('.consent-panel.floating')).toHaveCount(0);
  await page.getByRole('button', { name: /Tout refuser|Refuse all/ }).click();
  await expect(page.getByRole('checkbox')).not.toBeChecked();
  await expect(page.getByRole('button', { name: /Tout refuser|Refuse all/ })).toBeEnabled();
  expect(reads).toBe(1);
  expect(writes).toBe(1);
  expect(granted).toBe(false);
});

test('published editorial policy keeps consent and rights controls independent',async({page})=>{
  let writes=0,reads=0;
  await page.route('**/apiopen/project',route=>route.fulfill({json:{data:{name:'GDPR CT'}}}));
  await page.route('**/apiopen/gdpr/app/consent/state',route=>route.fulfill({json:{data:{enabled:true,complete:false,version:null,expires_at:null,purposes:[]}}}));
  await page.route('**/apiopen/gdpr/app/consent',route=>{writes++;return route.abort();});
  await page.route('**/apiopen/contents/app/*/key/gdpr.privacy_policy',route=>{
    reads++;
    expect(route.request().method()).toBe('GET');
    expect(route.request().headers()['authorization']).toBeUndefined();
    const locale=new URL(route.request().url()).pathname.split('/')[4];
    return route.fulfill({json:{data:{id:'a'.repeat(32),kind:'legal',locale,revision:1,title:'Editorial policy CT',body:'<p>Published privacy text</p>'}}});
  });
  await page.goto('http://localhost:4173/privacy');
  await expect(page.getByRole('heading',{name:'Editorial policy CT'})).toBeVisible();
  await expect(page.getByText('Published privacy text')).toBeVisible();
  await expect(page.getByRole('heading',{name:/Exercer vos droits|Exercise your rights/})).toBeVisible();
  await expect(page.getByText(/Aucun traceur facultatif|No optional trackers/)).toBeVisible();
  expect(reads).toBeGreaterThan(0);
  expect(writes).toBe(0);
});
