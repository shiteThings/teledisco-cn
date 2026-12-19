'use strict';
// Chave da API própria (api_id/api_hash de cada usuário): validação, gravação, troca só fora da conta,
// e a sessão da chave antiga não é reaproveitada.
const assert = require('assert');
const os = require('os');
const path = require('path');
const fs = require('fs');
require('../src/i18n').definir('pt-BR');
const { Engine } = require('../src/engine');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tdapi-'));
const HASH = '0123456789abcdef0123456789abcdef';
// o build público não traz chave embutida; a "embutida" é simulada pelas variáveis que src/chave-api.js lê
delete process.env.TELEDISCO_API_ID; delete process.env.TELEDISCO_API_HASH;
if (fs.existsSync(path.join(__dirname, '..', 'src', 'chave-api.dat'))) { console.log('PULADO: existe src/chave-api.dat (build com chave embutida)'); process.exit(0); }

try {
  // ---------- sem chave nenhuma: tela pede a chave ----------
  let gravado = null;
  const e = new Engine({ dataDir: path.join(tmp, 'd1'), rclonePath: 'x', config: {}, saveConfig: (c) => { gravado = { ...c }; } });
  let s = e.state();
  assert.strictEqual(s.hasApi, false);
  assert.strictEqual(s.apiPropria, null);
  assert.strictEqual(s.status, 'desconectado');
  console.log('OK: sem chave, a tela pede a chave da API');

  // ---------- validação ----------
  assert.throws(() => e.definirApi('', HASH), /só números/);
  assert.throws(() => e.definirApi('12a45', HASH), /só números/);
  assert.throws(() => e.definirApi('1234567', 'curto'), /32 caracteres/);
  assert.throws(() => e.definirApi('1234567', 'g'.repeat(32)), /32 caracteres/);
  assert.strictEqual(gravado, null, 'nada gravado com chave inválida');
  console.log('OK: api_id e api_hash inválidos são recusados');

  // ---------- grava (com espaços e maiúsculas, como vem de copiar e colar) ----------
  assert.strictEqual(e.definirApi(' 1234567 ', ' ' + HASH.toUpperCase() + '\n'), true);
  assert.strictEqual(gravado.apiId, '1234567');
  assert.strictEqual(gravado.apiHash, HASH);
  s = e.state();
  assert.strictEqual(s.hasApi, true);
  assert.strictEqual(s.apiPropria, '1234567');
  assert.ok(!JSON.stringify(s).includes(HASH), 'o api_hash nunca vai para a tela');
  assert.deepStrictEqual(e._api(), { apiId: '1234567', apiHash: HASH });
  console.log('OK: chave gravada; a tela só recebe o api_id');

  // ---------- trocar a chave descarta a sessão da chave antiga ----------
  e.config.session = 'SESSAO-ANTIGA';
  e.definirApi('1234567', HASH); // mesma chave: mantém
  assert.strictEqual(e.config.session, 'SESSAO-ANTIGA');
  e.definirApi('7654321', HASH);
  assert.strictEqual(e.config.session, '', 'chave nova: entra de novo');
  console.log('OK: trocar a chave descarta a sessão da chave antiga');

  // ---------- trocar no meio do login (aguardando código) volta para o início ----------
  e.status = 'aguardando-codigo';
  e.definirApi('1111111', HASH);
  assert.strictEqual(e.status, 'desconectado');
  console.log('OK: trocar a chave no meio do login volta para o início');

  // ---------- dentro da conta não pode trocar ----------
  e.status = 'conectado'; e.user = { id: '1', name: 'X' };
  assert.throws(() => e.definirApi('2222222', HASH), /Saia da conta/);
  assert.throws(() => e.limparApi(), /Saia da conta/);
  assert.strictEqual(e.config.apiId, '1111111');
  e.status = 'desconectado'; e.user = null;
  console.log('OK: dentro da conta a chave não pode ser trocada');

  // ---------- apagar: volta para a embutida (se houver) ----------
  const embutida = { apiId: '999', apiHash: 'f'.repeat(32) };
  process.env.TELEDISCO_API_ID = embutida.apiId; process.env.TELEDISCO_API_HASH = embutida.apiHash;
  assert.strictEqual(e.state().apiEmbutida, true);
  e.limparApi();
  assert.ok(!('apiId' in gravado) && !('apiHash' in gravado));
  assert.deepStrictEqual(e._api(), embutida);
  assert.strictEqual(e.state().apiPropria, null);
  console.log('OK: apagar a chave própria volta para a embutida');

  console.log('TUDO OK');
} finally {
  delete process.env.TELEDISCO_API_ID; delete process.env.TELEDISCO_API_HASH;
  fs.rmSync(tmp, { recursive: true, force: true });
}
