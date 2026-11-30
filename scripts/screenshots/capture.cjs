/**
 * Erzeugt die Screenshots der Landing Page (docs/assets) aus Mockdaten.
 *
 *   npx electron-vite build
 *   node scripts/screenshots/capture.cjs [Zielordner]
 *
 * Ablauf: frische Mock-DB in einem Temp-Ordner → App einmal starten (Migrationen)
 * → seed-mock-db.cjs → App erneut starten → Puppeteer nimmt die Seiten auf.
 * Die App läuft mit eigener DB (DB_PATH) und eigenem Benutzerverzeichnis: kein
 * API-Key, keine echten Daten, keine API-Aufrufe.
 */
const { spawn, execFileSync, execSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const root = path.join(__dirname, '../..');
const outDir = path.resolve(process.argv[2] || path.join(root, 'docs/assets'));
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'jmc-shots-'));
const dbPath = path.join(work, 'mock.db');
const electron = require(path.join(root, 'node_modules/electron'));
const puppeteer = require(path.join(root, 'node_modules/puppeteer'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function launchApp() {
  // cwd muss das Projekt sein (knexfile: Migrationen relativ). API-Keys leer setzen:
  // dotenv überschreibt keine vorhandenen Variablen, eine .env im Projekt greift also nicht.
  const env = { ...process.env, DB_PATH: dbPath, NODE_ENV: 'production', ANTHROPIC_API_KEY: '', OPENROUTER_API_KEY: '' };
  for (const k of ['ELECTRON_RENDERER_URL', 'ELECTRON_RUN_AS_NODE']) delete env[k];
  // Port 0: freier Port; Puppeteer verbindet sich nur mit dem Endpunkt, den diese Instanz
  // selbst meldet – nie mit einer anderen Electron-Sitzung, die zufällig debuggbar ist.
  const child = spawn(electron, ['.', `--user-data-dir=${path.join(work, 'userdata')}`, '--remote-debugging-port=0', '--lang=de'],
    { cwd: root, env, stdio: ['ignore', 'ignore', 'pipe'] });
  child.wsEndpoint = new Promise((resolve, reject) => {
    let buf = '';
    child.stderr.on('data', (d) => {
      buf += d;
      const m = buf.match(/DevTools listening on (ws:\/\/\S+)\r?\n/);
      if (m) resolve(m[1]);
    });
    child.on('exit', (code) => reject(new Error(`App beendet (Code ${code}), bevor DevTools bereit war`)));
  });
  return child;
}

function stop(child) {
  try {
    if (process.platform === 'win32') execSync(`taskkill /PID ${child.pid} /T /F`, { stdio: 'ignore' });
    else child.kill('SIGKILL');
  } catch { /* schon beendet */ }
}

async function connect(app) {
  const browserWSEndpoint = await app.wsEndpoint;
  for (let i = 0; i < 60; i++) {
    try {
      const browser = await puppeteer.connect({ browserWSEndpoint, defaultViewport: null });
      const page = (await browser.pages()).find((p) => p.url().includes('index.html'));
      if (page) return { browser, page };
      browser.disconnect();
    } catch { /* noch nicht bereit */ }
    await sleep(500);
  }
  throw new Error('App nicht erreichbar');
}

async function capture(page) {
  const shot = async (file, opts = {}) => {
    await page.screenshot({ path: path.join(outDir, file), type: 'jpeg', quality: 85, ...opts });
    console.log('  ✓', file);
  };
  const go = async (hash) => {
    await page.evaluate((h) => { location.hash = h; }, hash);
    await sleep(2000);
    await page.addStyleTag({ content: '::-webkit-scrollbar{display:none}' });
  };
  const view = (width, height, deviceScaleFactor = 1) => page.setViewport({ width, height, deviceScaleFactor });
  const clickTab = async (label) => {
    const [tab] = await page.$$(`xpath/.//button[@role="tab"][contains(., "${label}")]`);
    await tab.click();
    await sleep(1200);
  };

  // Job-Übersicht mit IDs
  await view(1440, 900);
  await go('#/jobs');
  const [idSwitch] = await page.$$('xpath/.//label[contains(., "ID anzeigen")]');
  if (idSwitch) { await idSwitch.click(); await sleep(600); }
  await shot('jobuebersicht.jpg');

  // Vorschaubild für LinkedIn & Co.: 1200×627
  await view(1440, 752, 1200 / 1440);
  await sleep(500);
  await shot('og-image.jpg');

  // Profil: Skills und Nachweise
  await view(1440, 900);
  await go('#/profile');
  await clickTab('Skills');
  await shot('skills.jpg');
  await clickTab('Zertifikate');
  await shot('zertifikate.jpg', { clip: { x: 240, y: 0, width: 1200, height: 790 } });

  // Job hinzufügen, mit eingefügter Beispielanzeige
  await go('#/jobs/add');
  await page.click('textarea:not([aria-hidden])');
  await page.keyboard.sendCharacter(SAMPLE_POSTING);
  await page.$eval('textarea:not([aria-hidden])', (el) => { el.blur(); el.scrollTop = 0; });
  await sleep(500);
  await shot('jobhinzufuegen.jpg', { clip: { x: 240, y: 0, width: 1200, height: 640 } });

  // Detailseite oben: Stellenbeschreibung mit Textschnitt-Hinweis
  await view(1440, 1100);
  await go('#/jobs/1');
  await shot('jobdetail.jpg', { clip: { x: 264, y: 40, width: 1160, height: 1060 } });

  // Matching-Ergebnis (rechte Spalte der Detailseite)
  const box = await page.evaluate(() => {
    const h = [...document.querySelectorAll('h5, h6')].find((e) => e.textContent.trim() === 'Matching-Ergebnis');
    const card = h && h.closest('.MuiPaper-root, .MuiCard-root');
    const r = (card || h).getBoundingClientRect();
    return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height };
  });
  await shot('matching.jpg', { captureBeyondViewport: true, clip: { x: box.x - 16, y: box.y - 16, width: box.width + 32, height: Math.min(box.height + 32, 1400) } });
}

const SAMPLE_POSTING = `Senior Test Automation Engineer (m/w/d)
Quietschente Software GmbH · Testville · hybrid

Ihre Aufgaben:
• Aufbau und Weiterentwicklung unseres Testautomatisierungs-Frameworks mit Playwright und TypeScript
• Integration der Tests in GitHub Actions
• API- und Lasttests für unsere Plattform

Ihr Profil:
• Mehrjährige Erfahrung in der Testautomatisierung
• Sehr gute Kenntnisse in TypeScript und Playwright
• ISTQB Advanced Level Test Automation Engineer (CTAL-TAE) wünschenswert

Gehalt: 4.800 – 6.200 € brutto/Monat`;

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  console.log('Mock-DB:', dbPath);
  let app = launchApp();
  try {
    await connect(app).then(({ browser }) => browser.disconnect()); // Migrationen sind gelaufen
  } finally {
    stop(app);
  }
  await sleep(1000);
  execFileSync(electron, [path.join(__dirname, 'seed-mock-db.cjs'), dbPath],
    { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }, stdio: 'inherit' });

  app = launchApp();
  try {
    const { browser, page } = await connect(app);
    await sleep(1500);
    await capture(page);
    browser.disconnect();
  } finally {
    stop(app);
  }
  console.log('Fertig:', outDir);
})().catch((e) => { console.error(e); process.exit(1); });
