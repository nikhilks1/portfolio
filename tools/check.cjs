'use strict';

// Local preview and release checks. No dependencies outside Node.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { createServer } = require('node:http');
const { join } = require('node:path');
const { Script } = require('node:vm');

const read = file => readFileSync(join(__dirname, '..', file));
const files = new Map([
  ['index.html', 'text/html; charset=utf-8'],
  ['favicon.svg', 'image/svg+xml'],
  ['og.png', 'image/png'],
  ['assets/portfolio.css', 'text/css; charset=utf-8'],
  ['assets/portfolio.js', 'text/javascript'],
  ['assets/topology.js', 'text/javascript'],
  ['assets/topology-fallback.svg', 'image/svg+xml'],
  ['assets/vendor/three.min.js', 'text/javascript'],
  ['assets/vendor/jetbrains-mono.woff2', 'font/woff2'],
  ['assets/vendor/space-grotesk.woff2', 'font/woff2'],
  ['files/Nikhil_KS_NetworkEngineer.pdf', 'application/pdf']
]);

// The project has one catch-all rule. Stop if the host config changes format.
const [rule, ...lines] = read('_headers').toString().trim().split(/\r?\n/);
assert.equal(rule, '/*');
const headers = Object.fromEntries(lines.map(line => {
  const pair = line.match(/^\s+([\w-]+): (.+)$/);
  assert(pair, 'Unexpected header line: ' + line);
  return pair.slice(1);
}));

function checkPage() {
  const html = read('index.html').toString();
  const css = read('assets/portfolio.css').toString();
  const policy = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
  assert.equal(headers['Content-Security-Policy'], policy + "; frame-ancestors 'none'");
  assert.match(policy, /script-src 'self';/);
  assert.doesNotMatch(policy, /unsafe-|data:|\*/);
  assert.doesNotMatch(html, /<style\b|\s(?:on\w+|style)=|javascript:/i);
  JSON.parse(html.match(/<script type="application\/ld\+json">([^]*?)<\/script>/)[1]);
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
  assert.equal(ids.length, new Set(ids).size, 'Duplicate ID');
  for (const [, id] of html.matchAll(/href="#([^"]+)"/g)) assert(ids.includes(id), id);
  for (const [, path] of html.matchAll(/(?:href|src|content)="\.\/([^"]+)"/g)) {
    assert(files.has(path), 'Unlisted file: ' + path);
  }
  for (const [, path] of css.matchAll(/url\("\.\/([^"]+)"\)/g)) {
    assert(files.has('assets/' + path), path);
  }
  for (const [tag] of html.matchAll(/<script\b[^>]*>/g)) {
    assert(tag.includes('type="application/ld+json"') || tag.includes('defer src="./assets/'), tag);
  }
  for (const [tag] of html.matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)) {
    assert(tag.includes('rel="noopener noreferrer"'), tag);
  }
  assert.equal(html.match(/class="mail" href="([^"]+)"/)[1], html.match(/<form .*?action="([^"]+)"/)[1]);
  for (const file of files.keys()) {
    const data = read(file);
    assert(data.length, file);
    if (file.endsWith('.js')) new Script(data.toString(), { filename: file });
  }
}

const server = createServer((req, res) => {
  const path = req.url.split('?')[0];
  const file = path === '/' ? 'index.html' : path.slice(1);
  const type = files.get(file);
  res.setHeaders(new Map(Object.entries(headers)));
  res.setHeader('Cache-Control', 'no-store');
  if (!['GET', 'HEAD'].includes(req.method)) return res.writeHead(405).end();
  if (!type) return res.writeHead(404).end();
  try {
    const data = read(file);
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': data.length });
    res.end(data);
  } catch {
    res.writeHead(500).end();
  }
});

if (process.argv.includes('--build')) {
  checkPage();
  const { mkdirSync, copyFileSync } = require('node:fs');
  const { dirname } = require('node:path');
  const output = join(__dirname, '..', 'dist');
  mkdirSync(output);
  for (const file of files.keys()) {
    const destination = join(output, file);
    mkdirSync(dirname(destination), { recursive: true });
    copyFileSync(join(__dirname, '..', file), destination);
  }
  console.log('Built ' + files.size + ' public files.');
  process.exit(0);
}

const preview = process.argv.includes('--serve');
checkPage();
server.listen(preview ? 8080 : 0, '127.0.0.1', async () => {
  const base = 'http://127.0.0.1:' + server.address().port + '/';
  if (preview) return console.log('Preview at ' + base + '  (Ctrl+C to stop)');
  try {
    for (const [path, type] of files) {
      const response = await fetch(base + path);
      assert.equal(response.status, 200, path);
      assert.equal(response.headers.get('content-type'), type);
      for (const [key, value] of Object.entries(headers)) assert.equal(response.headers.get(key), value);
      assert.deepEqual(Buffer.from(await response.arrayBuffer()), read(path));
    }
    assert.equal((await fetch(base, { method: 'HEAD' })).status, 200);
    assert.equal((await fetch(base + 'README.md')).status, 404);
    assert.equal((await fetch(base, { method: 'POST' })).status, 405);
    console.log('Passed page checks, ' + files.size + ' file responses and local header checks.');
  } finally {
    server.close();
  }
});
