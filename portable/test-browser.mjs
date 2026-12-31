// Run with Playwright available to Node. Tests write fictitious data ONLY to
// a fresh, disposable browser profile on the self-contained demo origin.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
const { chromium } = createRequire(import.meta.url)('playwright-core');
const address = process.argv[2] || new URL('../public/al-hashim-essai.html', import.meta.url).toString();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--disable-gpu'] });
const errors = [];
const network = [];
let page;
try {
  const context = await browser.newContext({
    viewport: { width: 384, height: 822 }, isMobile: true, hasTouch: true,
    acceptDownloads: true, offline: address.startsWith('file:'),
    userAgent: 'Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36',
  });
  context.setDefaultTimeout(6000);
  context.setDefaultNavigationTimeout(45000);
  context.on('page', tab => {
    tab.on('pageerror', e => { console.error('Page error:', e.message.slice(0,250)); errors.push(e.message); });
    tab.on('console', msg => { if (msg.type() === 'error') console.log('Browser:', msg.text().slice(0,235)); });
    tab.on('request', r => {
      if (['xhr', 'fetch'].includes(r.resourceType()) || r.method() !== 'GET') network.push([r.resourceType(), r.method(), new URL(r.url()).pathname.slice(0,60)]);
    });
  });
  const visible = text => page.getByText(text, {exact:false}).first().waitFor({state:'visible'});
  const width = async label => {
    const [total, client] = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    if (total > client + 1) console.log('Overflow:', label, total, client);
  };
  const btn = (name, root = page.locator('main')) => root.getByRole('button', {name}).first();
  const nav = async name => {
    await btn('Ouvrir le menu',page.locator('header')).click();
    await btn(name,page.locator('nav')).click();
    await page.locator('header h1').filter({hasText:name}).waitFor();
    await width(name);
  };
  const load = async () => {
    page = await context.newPage();
    const response = await page.goto(address, {waitUntil:'domcontentloaded'});
    if (response) assert.equal(response.status(), 200);
    await page.locator('.profile-stack button').first().waitFor();
    await width('Portal');
  };
  const start = async role => {
    await page.locator('.profile-action').filter({hasText:role}).first().click();
    await page.locator('header h1').filter({hasText:'Tableau de bord'}).waitFor();
    await width('Dashboard');
  };
  const exit = async () => {
    await btn('Changer de profil', page.locator('header')).click();
    await page.locator('.profile-action').first().waitFor();
  };
  const form = () => page.locator('main form:visible').last();
  const submit = async () => {
    await form().locator('button[type=submit]').click();
    await page.locator('main form:visible').waitFor({state:'hidden'});
  };
  const pdf = async (root) => {
    const [file] = await Promise.all([page.waitForEvent('download'), btn('PDF',root).click()]);
    assert.ok(file.suggestedFilename().startsWith('DEMO_'));
    const bytes = await readFile(await file.path());
    assert.ok(bytes.toString('ascii',0,4)==='%PDF' && bytes.length>2500);
    assert.ok(bytes.toString('latin1').includes('SANS VALEUR OFFICIELLE'));
  };
  await load();
  assert.equal(await page.locator('.profile-action').count(),4);
  assert.equal(await page.locator('[type=password]').count(),0);
  await start('Administrateur');
  await visible('Direction (démo)');
  console.log('OK 1/10 dashboard');
  await nav('Apprenants');
  await btn('Inscrire un Apprenant').click();
  for (const [i, name] of ['EssaiLocal','Luc',null,null,'Adresse fictive','Parent fictif','000000','Contact fictif','000000',null].entries()) {
    if (name) await form().locator('input[required]').nth(i).fill(name);
  }
  await submit();
  await visible('ESSAILOCAL');
  const row = page.locator('tbody tr').filter({hasText:'ESSAILOCAL'});
  assert.match(await row.innerText(),/ALH-\d{4}-\d+/);
  console.log('OK 2/10 automatic learner number');
  await nav('Gestion Financière');
  await btn('Encaisser Scolarité').click();
  await form().locator('select').nth(1).selectOption('INSCRIPTION');
  await submit();
  const payRow=page.locator('tbody tr').filter({hasText:'ESSAILOCAL'});
  await payRow.waitFor();
  await pdf(payRow);
  console.log('OK 3/10 receipt PDF with test marking');
  await nav('Formations & Classes');
  await btn('Évaluations').click();
  await btn('Enregistrer une Évaluation').click();
  await form().locator('[placeholder*="Examen pratique"]').fill('Contrôle local');
  await submit(); await visible('Contrôle local');
  console.log('OK 4/10 evaluation');
  await nav('Présences & Appel');
  await btn('Retard', page.locator('tbody tr').first()).click();
  await btn(/Enregistrer l.appel/).click();
  await page.getByText(/enregistré pour/).waitFor();
  await btn('Historique').click();
  await visible('Retard (10 min)');
  console.log('OK 5/10 attendance');
  await nav('Enseignants & Personnel');
  await btn('Nouveau Profil').click();
  for (const [i, value] of ['Nora','TestLocal','00000','Spécialité fictive'].entries()) await form().locator('input[required]').nth(i).fill(value);
  await submit(); await visible('Nora TestLocal');
  console.log('OK 6/10 staff');
  await nav('Hébergement & Repas');
  await btn('Ajouter une Chambre').click();
  await form().locator('input').first().fill('TESTMOBILE');
  await submit(); await visible('TESTMOBILE');
  console.log('OK 7/10 boarding');
  await nav('Documents & Certificats');
  await btn('Émettre Attestation').click();
  await submit();
  const documentRow=page.locator('tbody tr').filter({hasText:'ESSAILOCAL'});
  await pdf(documentRow);
  console.log('OK 8/10 document PDF');
  await nav('Équipements & Ateliers');
  await btn('Ajouter Matériel').click();
  await form().locator('input[required]').first().fill('Test du matériel');
  await form().locator('input[required]').last().fill('Atelier fictif');
  await submit(); await visible('Test du matériel');
  console.log('OK 9/10 inventory');
  await nav('Communication & Parents');
  await btn('Nouvelle Annonce').click();
  await form().locator('input[required]').fill('Test du navigateur');
  await form().locator('textarea').fill('Essai en cours.');
  await submit(); await visible('Test du navigateur');
  console.log('OK 10/10 announcements');
  await nav('Utilisateurs & Rôles');
  await btn('Créer un Compte').click();
  assert.equal(await page.locator('input[type=password]').count(), 0);
  await form().locator('input[required]').nth(0).fill('Compte Démo');
  await form().locator('input[required]').nth(1).fill('comptedemo');
  await form().locator('input[required]').nth(2).fill('essai@example.invalid');
  await submit(); await visible('Compte Démo');
  await nav('Paramètres & Sécurité');
  await btn('Paramètres Centre').click();
  await form().locator('input').nth(1).fill('Nom fictif');
  await form().locator('button[type=submit]').click(); await visible('établissement enregistrés');
  console.log('OK test profiles and settings');
  await page.close();
  await load();
  await start('Secrétariat');
  assert.equal(await btn('Gestion Financière',page.locator('nav')).count(),0);
  await nav('Apprenants'); await visible('ESSAILOCAL');
  await exit();
  await start('Comptable');
  assert.equal(await btn('Présences',page.locator('nav')).count(),0);
  await nav('Gestion Financière'); await visible('ESSAILOCAL');
  await exit();
  await start('Enseignant');
  assert.equal(await btn('Gestion Financière',page.locator('nav')).count(),0);
  await nav('Apprenants');
  assert.equal(await page.getByText('ESSAILOCAL', {exact:false}).count(),0);
  console.log('OK reopen and four roles');
  console.log('Network / console:', network, errors.length);
  assert.deepEqual(network, []);
  assert.deepEqual(errors, []);
} catch (e) {
  if (page && !page.isClosed()) {
    console.error((await page.locator('body').innerText()).slice(0,1250));
    console.error(await page.locator('form :invalid').evaluateAll(els=>els.map(e=>e.outerHTML.slice(0,85))));
  }
  throw e;
} finally { await browser.close(); }
