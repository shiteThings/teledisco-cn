'use strict';
// Idiomas da interface (i18n). Um só dicionário por idioma, usado pelo processo principal (bandeja,
// diálogos, erros, registro) e enviado à janela pelo IPC. Chave ausente: cai para o inglês, depois
// para o português, depois mostra a própria chave.
const DICIONARIOS = {
  'zh-CN': require('./locales/zh-CN'),
  en: require('./locales/en'),
  'pt-BR': require('./locales/pt-BR'),
};

/** Idiomas oferecidos, cada um com o nome no próprio idioma. */
const IDIOMAS = [
  { code: 'zh-CN', name: '简体中文' },
  { code: 'en', name: 'English' },
  { code: 'pt-BR', name: 'Português (Brasil)' },
];

let atual = 'en';

// Nome do app (src/marca.js): os textos usam {app} e o nome fica num lugar só.
const NOME_APP = require('./marca').nome;
const preencher = (s, p) => s.replace(/\{(\w+)\}/g, (m, n) => (p && n in p ? String(p[n]) : n === 'app' ? NOME_APP : m));

/** Escolhe o idioma pela lista de idiomas do sistema (ex.: ['zh-Hans-CN', 'en-US']); o 1º suportado vence. */
function detectar(locales) {
  for (const l of locales || []) {
    const s = String(l || '').toLowerCase();
    if (s.startsWith('zh')) return 'zh-CN';
    if (s.startsWith('pt')) return 'pt-BR';
    if (s.startsWith('en')) return 'en';
  }
  return 'en';
}

/** Valor salvo na config: 'auto' (segue o sistema) ou um código de IDIOMAS. */
function resolver(preferencia, locales) {
  return DICIONARIOS[preferencia] ? preferencia : detectar(locales);
}

function definir(code) { if (DICIONARIOS[code]) atual = code; return atual; }
function idioma() { return atual; }

/** Dicionário completo para a janela, com {app} já trocado pelo nome do app. */
function dicionario(code = atual) {
  const d = { ...DICIONARIOS['pt-BR'], ...DICIONARIOS.en, ...DICIONARIOS[code] };
  for (const k of Object.keys(d)) d[k] = d[k].replace(/\{app\}/g, NOME_APP);
  return d;
}

/** t('chave', {nome: 'x'}) -> texto com {nome} trocado. */
function t(chave, p) {
  let s = DICIONARIOS[atual][chave];
  if (s === undefined) s = DICIONARIOS.en[chave];
  if (s === undefined) s = DICIONARIOS['pt-BR'][chave];
  if (s === undefined) return chave;
  return preencher(s, p);
}

module.exports = { t, definir, idioma, dicionario, detectar, resolver, IDIOMAS, NOME_APP };
