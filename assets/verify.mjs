/* ============================================================
   Verificador do deck — smoke test headless.

   Deixe na pasta do deck e rode:   node verify.mjs
   (args opcionais: node verify.mjs [arquivoDoDeck] [pasta])
     arquivoDoDeck  default index.html
     pasta          default a pasta onde o verify.mjs está

   Requer: Node 21+ (fetch/WebSocket globais) e Google Chrome.
   CHROME=/caminho/do/chrome sobrescreve a detecção.

   Serve a pasta, dirige um Chrome headless via DevTools Protocol
   e testa o motor de verdade:
     1. slides renderizam e o contador bate com a contagem
     2. o TOC lateral é injetado
     3. navegação por teclado (→, End, Home)
     4. deep-link ?s=N abre o slide certo
     5. notas (aside.notes) não vazam para o slide
     6. presenter sincroniza (next no presenter avança o deck)
   Sai com código != 0 se qualquer checagem falhar.
   ============================================================ */
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';

const HERE = dirname(fileURLToPath(import.meta.url));
const DECK_FILE = process.argv[2] || 'index.html';
const ROOT = process.argv[3] || HERE;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2' };

const CHROME_CANDIDATES = [
  process.env.CHROME,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
].filter(Boolean);
const chromePath = CHROME_CANDIDATES.find((p) => existsSync(p));

function fail(msg) { console.error('✗ ' + msg); process.exitCode = 1; }
function ok(msg) { console.log('✓ ' + msg); }

// --- servidor estático mínimo ---
function serve(root) {
  return new Promise((resolve) => {
    const srv = createServer(async (req, res) => {
      try {
        let p = decodeURIComponent(req.url.split('?')[0]);
        if (p === '/') p = '/' + DECK_FILE;
        const fp = join(root, p);
        const body = await readFile(fp);
        res.writeHead(200, { 'Content-Type': MIME[extname(fp)] || 'application/octet-stream' });
        res.end(body);
      } catch { res.writeHead(404); res.end('not found'); }
    });
    srv.listen(0, '127.0.0.1', () => resolve({ srv, port: srv.address().port }));
  });
}

// --- cliente CDP mínimo (HTTP + WebSocket do DevTools) ---
async function connect(dbgPort) {
  const base = `http://127.0.0.1:${dbgPort}`;
  async function openTarget(url) {
    const r = await fetch(`${base}/json/new?${encodeURIComponent(url)}`, { method: 'PUT' });
    const t = await r.json();
    const ws = new WebSocket(t.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.addEventListener('open', res); ws.addEventListener('error', rej); });
    let id = 0;
    const call = (method, params) => new Promise((res) => {
      const mid = ++id;
      const h = (m) => { const d = JSON.parse(m.data); if (d.id === mid) { ws.removeEventListener('message', h); res(d.result); } };
      ws.addEventListener('message', h);
      ws.send(JSON.stringify({ id: mid, method, params }));
    });
    const evalJS = async (expr) => (await call('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })).result?.value;
    return { evalJS };
  }
  return { openTarget };
}

(async () => {
  if (!chromePath) { console.error('✗ Chrome não encontrado. Rode com CHROME=/caminho/do/chrome.'); process.exit(2); }
  try { await stat(join(ROOT, DECK_FILE)); } catch { console.error(`✗ ${DECK_FILE} não existe em ${ROOT}`); process.exit(2); }

  const { srv, port } = await serve(ROOT);
  const dbgPort = 9222 + Math.floor((port % 500));
  const profile = join(ROOT, '.verify-chrome-profile');
  const chrome = spawn(chromePath, [
    '--headless=new', '--disable-gpu', '--no-sandbox',
    `--remote-debugging-port=${dbgPort}`, `--user-data-dir=${profile}`, 'about:blank',
  ], { stdio: 'ignore' });
  await sleep(1400);

  const url = (q = '') => `http://127.0.0.1:${port}/${DECK_FILE}${q}`;
  try {
    const { openTarget } = await connect(dbgPort);

    // 1) render + contador
    const deck = await openTarget(url());
    await sleep(1600);
    const total = await deck.evalJS('document.getElementById("total-slides")?.textContent');
    const realCount = await deck.evalJS('document.querySelectorAll(".slide").length');
    if (+total > 0 && +total === realCount) ok(`renderiza ${realCount} slides (contador bate)`);
    else fail(`contador ${total} != contagem ${realCount}`);

    // 2) TOC injetado
    const toc = await deck.evalJS('document.querySelectorAll(".sidebar-item").length');
    if (+toc === realCount) ok('TOC lateral injetado'); else fail(`TOC com ${toc} itens; esperado ${realCount}`);

    // 3) navegação por teclado (o slide 1 do template não tem passos)
    const cur = () => deck.evalJS('document.getElementById("current-slide").textContent');
    const key = (k) => deck.evalJS(`document.dispatchEvent(new KeyboardEvent("keydown",{key:${JSON.stringify(k)}}))`);
    const start = await cur();
    await key('ArrowRight'); await sleep(700);
    const afterRight = await cur();
    await key('End'); await sleep(700);
    const afterEnd = await cur();
    await key('Home'); await sleep(700);
    const afterHome = await cur();
    if (afterRight === '2' && +afterEnd === realCount && afterHome === '1') ok('teclado (→, End, Home)');
    else fail(`teclado errado: início=${start} →=${afterRight} End=${afterEnd} Home=${afterHome}`);

    // 4) deep-link — still=1 não abre canal, então não interfere no presenter
    if (realCount >= 2) {
      const dl = await openTarget(url('?s=1&still=1'));
      await sleep(900);
      const dlCur = await dl.evalJS('document.getElementById("current-slide").textContent');
      if (dlCur === '2') ok('deep-link ?s=N'); else fail(`?s=1 mostrou ${dlCur}, esperado 2`);
      // 5) notas não vazam
      const leaked = await dl.evalJS('[...document.querySelectorAll("aside.notes")].some(a => a.offsetParent !== null)');
      if (leaked === false) ok('aside.notes invisível no slide'); else fail('aside.notes está renderizando no slide');
    }

    // 6) sync do presenter
    const presenterExists = existsSync(join(ROOT, 'presenter.html'));
    if (presenterExists && realCount >= 2) {
      const pres = await openTarget(`http://127.0.0.1:${port}/presenter.html?deck=${DECK_FILE}`);
      await sleep(1600);
      const before = await cur();
      await pres.evalJS('document.getElementById("next").click()'); await sleep(900);
      const afterPres = await cur();
      const presShows = await pres.evalJS('document.getElementById("cur").textContent');
      if (+afterPres === +before + 1 && presShows === afterPres) ok('presenter sincroniza o deck');
      else fail(`sync errado: deck ${before}→${afterPres}, presenter mostra ${presShows}`);
    } else if (!presenterExists) {
      console.log('· presenter.html ausente — checagem de presenter pulada');
    }
  } finally {
    chrome.kill();
    srv.close();
  }

  if (process.exitCode) console.error('\nVerificação do deck FALHOU.');
  else console.log('\nTodas as checagens passaram.');
  process.exit(process.exitCode || 0);
})();
