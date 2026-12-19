'use strict';
// Idiomas: os 3 dicionários têm as mesmas chaves e os mesmos {parâmetros}, toda chave usada no código
// existe, e a detecção pelo idioma do Windows escolhe o idioma certo.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const L = { pt: require(path.join(root, 'src/locales/pt-BR')), en: require(path.join(root, 'src/locales/en')), zh: require(path.join(root, 'src/locales/zh-CN')) };
let erros = 0;
const all = new Set(Object.values(L).flatMap(Object.keys));
const params = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
for (const k of all) {
  for (const [n, d] of Object.entries(L)) if (!(k in d)) { console.log('FALTA', n, k); erros++; }
  if (L.pt[k] && L.en[k] && L.zh[k] && (params(L.pt[k]) !== params(L.en[k]) || params(L.pt[k]) !== params(L.zh[k]))) { console.log('PARAMS', k, params(L.pt[k]), '|', params(L.en[k]), '|', params(L.zh[k])); erros++; }
}
// chaves usadas no código
const usados = new Set();
const arquivos = ['main.js', 'renderer/app.js', 'renderer/index.html', ...fs.readdirSync(path.join(root, 'src')).filter((f) => f.endsWith('.js')).map((f) => 'src/' + f)];
for (const f of arquivos) {
  const s = fs.readFileSync(path.join(root, f), 'utf8');
  for (const m of s.matchAll(/\b(?:t|tr)\('([\w.]+)'/g)) usados.add(m[1]);
  for (const m of s.matchAll(/data-i18n(?:-html|-placeholder|-alt)?="([\w.]+)"/g)) usados.add(m[1]);
}
// chaves montadas dinamicamente
['act.enviando', 'act.baixando', 'conv.salvas', 'conv.canal', 'conv.grupo'].forEach((k) => usados.add(k));
// códigos de erro do Telegram traduzidos em main.js (traduz): lidos do próprio main.js
const codigos = /const codigos = \[([^\]]+)\]/.exec(fs.readFileSync(path.join(root, 'main.js'), 'utf8'));
if (!codigos) { console.log('não achei a lista de códigos em main.js'); erros++; }
else for (const m of codigos[1].matchAll(/'(\w+)'/g)) usados.add('err.' + m[1]);
for (const k of usados) if (!all.has(k) && !/\.$/.test(k) && k !== 'chave') { console.log('USADA SEM TEXTO', k); erros++; }
for (const k of all) if (!usados.has(k)) { console.log('SEM USO', k); erros++; }
// html só onde a chave termina em Html
const s = fs.readFileSync(path.join(root, 'renderer/index.html'), 'utf8');
for (const m of s.matchAll(/data-i18n="([\w.]+)"/g)) if (/<\w/.test(L.zh[m[1]] || '')) { console.log('TAG em data-i18n', m[1]); erros++; }
// i18n.js
const i = require(path.join(root, 'src/i18n'));
const casos = [[['zh-Hans-CN', 'en-US'], 'zh-CN'], [['zh-TW'], 'zh-CN'], [['pt-BR'], 'pt-BR'], [['pt-PT'], 'pt-BR'], [['fr-FR', 'en-GB'], 'en'], [['ja-JP'], 'en'], [[], 'en'], [['en-US', 'zh-CN'], 'en']];
for (const [ent, esp] of casos) { const r = i.detectar(ent); if (r !== esp) { console.log('DETECTAR', ent, r, '!=', esp); erros++; } }
if (i.resolver('auto', ['zh-CN']) !== 'zh-CN' || i.resolver('pt-BR', ['zh-CN']) !== 'pt-BR' || i.resolver('xx', ['ja']) !== 'en') { console.log('RESOLVER falhou'); erros++; }
console.log(erros ? `FALHOU: ${erros} erro(s)` : `TUDO OK (${all.size} textos x 3 idiomas)`);
process.exit(erros ? 1 : 0);
