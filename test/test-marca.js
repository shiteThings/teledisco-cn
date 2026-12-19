'use strict';
// Nome e IDs desta versão não oficial: vêm só de src/marca.js e continuam funcionando no app empacotado.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const ler = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const marca = require('../src/marca');

for (const k of ['nome', 'appId', 'arquivo', 'originalUrl']) assert.ok(marca[k], `marca.${k} vazio`);
assert.notStrictEqual(marca.appId, 'tech.xerife.teledisco', 'appId igual ao do original: as duas versões conflitariam');
assert.notStrictEqual(marca.nome, 'Xerife TeleDisco', 'nome igual ao do original');
console.log('OK: nome e ID próprios, diferentes do original');

// o electron-builder usa o "build" do package.json se existir, e aí ignora o electron-builder.js
const pkg = JSON.parse(ler('package.json'));
assert.ok(!('build' in pkg), 'package.json não pode ter "build": a configuração fica em electron-builder.cjs');
// com .js o cmd do Windows roda o arquivo no WScript em vez do electron-builder (PATHEXT tem .JS)
assert.ok(!fs.existsSync(path.join(root, 'electron-builder.js')), 'use electron-builder.cjs, não .js');
assert.notStrictEqual(pkg.name, 'xerife-teledisco', 'name igual ao original: a pasta de dados seria a mesma');
const cfg = require('../electron-builder.cjs');
assert.strictEqual(cfg.appId, marca.appId);
assert.strictEqual(cfg.productName, marca.nome);
assert.ok(cfg.nsis.artifactName.startsWith(marca.arquivo + '-') && cfg.portable.artifactName.startsWith(marca.arquivo + '-'));
console.log('OK: electron-builder.cjs usa src/marca.js');

// no app empacotado o package.json não tem "build": nenhum código pode ler dali
for (const f of ['main.js', 'preload.js', ...fs.readdirSync(path.join(root, 'src')).filter((x) => x.endsWith('.js')).map((x) => 'src/' + x)]) {
  assert.ok(!/package\.json['"]\)\s*\.build/.test(ler(f)), `${f} lê "build" do package.json (não existe no app empacotado)`);
}
console.log('OK: nenhum código lê "build" do package.json');

// a Release usa os mesmos nomes que o electron-builder gera
const wf = ler('.github/workflows/build.yml');
for (const s of [`"${marca.arquivo}-*-$($par[0]).exe"`, `@('setup', 'Setup')`, `@('portable', 'Portable')`]) assert.ok(wf.includes(s), `build.yml não usa ${s}`);
console.log('OK: o workflow usa os nomes dos instaladores');

// formato de dados igual ao original (mesmo canal do Telegram nas duas versões)
assert.ok(ler('src/telegram.js').includes("const CHANNEL_TITLE = 'Xerife TeleDisco';"));
assert.ok(ler('src/telegram.js').includes("const CHANNEL_MARK = '#teledisco-v1';"));
assert.ok(ler('src/index-store.js').includes("app: 'xerife-teledisco'"));
console.log('OK: canal e índice no mesmo formato do original');
console.log('TUDO OK');
