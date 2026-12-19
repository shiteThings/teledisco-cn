// Interface do Xerife TeleDisco (sem Node: só window.api via preload)
const $ = (id) => document.getElementById(id);
const api = window.api;
let estado = null;
let telaAtual = 'unidade';
let aba = 'qr';
let qrPedido = false;
let editandoApi = false; // usuário abriu "Trocar chave da API"

// ---------- idioma ----------
// O dicionário vem do processo principal (src/locales/*.js), assim os textos ficam num lugar só.
let L = { lang: 'en', setting: 'auto', sistema: 'en', langs: [], dict: {} };
const t = (k, p) => {
  const s = L.dict[k] ?? k;
  return p ? s.replace(/\{(\w+)\}/g, (m, n) => (n in p ? String(p[n]) : m)) : s;
};
const num = (n) => Number(n || 0).toLocaleString(L.lang);
const quando = (ts) => (ts ? new Date(ts).toLocaleString(L.lang, { dateStyle: 'short', timeStyle: 'short' }) : '');

function rotuloIntervalo(min) {
  if (min === 1440) return t('sync.1dia');
  if (min === 60) return t('sync.1hora');
  if (min > 60 && min % 60 === 0) return t('sync.horas', { n: min / 60 });
  return t('sync.minutos', { n: min });
}

function preencherIdiomas() {
  const nomeSistema = (L.langs.find((x) => x.code === L.sistema) || {}).name || L.sistema;
  for (const sel of document.querySelectorAll('.sel-idioma')) {
    sel.innerHTML = '';
    sel.add(new Option(t('idioma.auto', { nome: nomeSistema }), 'auto'));
    for (const l of L.langs) sel.add(new Option(l.name, l.code));
    sel.value = L.setting;
  }
}

function aplicarIdioma(info) {
  if (!info) return;
  L = info;
  document.documentElement.lang = L.lang;
  document.title = t('app.nome');
  for (const el of document.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const el of document.querySelectorAll('[data-i18n-html]')) el.innerHTML = t(el.dataset.i18nHtml); // textos nossos (src/locales)
  for (const el of document.querySelectorAll('[data-i18n-placeholder]')) el.placeholder = t(el.dataset.i18nPlaceholder);
  for (const el of document.querySelectorAll('[data-i18n-alt]')) el.alt = t(el.dataset.i18nAlt);
  for (const o of $('syncIntervalo').options) o.textContent = rotuloIntervalo(Number(o.value));
  preencherIdiomas();
  // força redesenhar o que é montado por código
  pastasAssin = '';
  if (conversas) desenharConversas();
  previa();
  if (estado) render(estado);
  document.body.classList.remove('i18n-pendente');
}

for (const sel of document.querySelectorAll('.sel-idioma')) {
  sel.addEventListener('change', async () => {
    const info = await chamar(sel, 'definirIdioma', sel.value);
    if (info) aplicarIdioma(info);
  });
}
api.aoMudarIdioma(aplicarIdioma);

const fmt = (b) => {
  if (!b) return '0 B';
  const u = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  const i = Math.min(Math.floor(Math.log(b) / Math.log(1024)), u.length - 1);
  const casas = i ? 1 : 0;
  return (b / 1024 ** i).toLocaleString(L.lang, { minimumFractionDigits: casas, maximumFractionDigits: casas }) + ' ' + u[i];
};

function toast(msg, erro) {
  const el = $('toast');
  el.textContent = msg; el.className = 'toast' + (erro ? ' erro' : '');
  clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.add('oculto'), erro ? 7000 : 3500);
}

async function chamar(botao, fn, ...args) {
  if (botao) botao.disabled = true;
  const erroEl = botao && botao.closest('.cartao') ? botao.closest('.cartao').querySelector('.erro-inline') : null;
  if (erroEl) erroEl.classList.add('oculto');
  try {
    const r = await api[fn](...args);
    if (!r.ok) { toast(r.error, true); if (erroEl) { erroEl.textContent = r.error; erroEl.classList.remove('oculto'); } return null; }
    return r.data === undefined ? true : r.data;
  } finally { if (botao) botao.disabled = false; }
}

function mostrar(id) {
  for (const s of document.querySelectorAll('.tela')) s.classList.toggle('oculto', s.id !== id);
}

function render(s) {
  estado = s;
  const logado = s.status === 'conectado' || s.status === 'montado';
  document.querySelector('nav').classList.toggle('oculto', !logado);
  $('usuario').innerHTML = s.user ? '<span></span><br><b></b>' : '';
  if (s.user) {
    $('usuario').querySelector('span').textContent = t('usuario.conectadoComo');
    $('usuario').querySelector('b').textContent = s.user.name || s.user.phone;
  }

  if (!logado) {
    mostrar('telaLogin');
    const reconectando = s.status === 'reconectando';
    $('passoReconectando').classList.toggle('oculto', !reconectando);
    $('dicaReconectando').textContent = s.semRede ? t('login.semRede') : t('login.usandoSalvo');
    // sem chave da API (build público) ou trocando: mostra só a configuração da chave
    const pedeApi = !reconectando && (!s.hasApi || editandoApi);
    $('passoApi').classList.toggle('oculto', !pedeApi);
    $('btCancelarApi').classList.toggle('oculto', !s.hasApi);
    $('btLimparApi').classList.toggle('oculto', !(s.apiPropria && s.apiEmbutida));
    const inicio = !pedeApi && (s.status === 'desconectado' || s.status === 'aguardando-qr');
    $('abas').classList.toggle('oculto', !inicio);
    $('apiInfo').classList.toggle('oculto', !inicio);
    $('apiInfoTxt').textContent = s.apiPropria ? t('api.usandoPropria', { id: s.apiPropria }) : t('api.usandoEmbutida');
    $('passoQr').classList.toggle('oculto', !(inicio && aba === 'qr'));
    $('passoTel').classList.toggle('oculto', !(inicio && aba === 'tel'));
    $('passoCod').classList.toggle('oculto', pedeApi || s.status !== 'aguardando-codigo');
    $('passoSenha').classList.toggle('oculto', pedeApi || s.status !== 'aguardando-senha');
    document.querySelectorAll('.aba').forEach((x) => x.classList.toggle('ativo', x.dataset.aba === aba));
    if (s.qr) { $('qrImg').src = s.qr.dataUrl; $('qrCarregando').classList.add('oculto'); }
    else { $('qrImg').removeAttribute('src'); $('qrCarregando').classList.remove('oculto'); }
    // QR Code começa sozinho, sem clicar em nada
    if (s.hasApi && !pedeApi && aba === 'qr' && s.status === 'desconectado' && !qrPedido) { qrPedido = true; api.qrIniciar(); }
    if (s.status === 'aguardando-qr') qrPedido = true;
  } else {
    qrPedido = false;
    mostrar({ unidade: 'telaUnidade', sync: 'telaSync', opcoes: 'telaOpcoes', registro: 'telaRegistro' }[telaAtual]);
    renderSync(s.sync);
  }

  // painel da unidade
  const m = s.mounted;
  $('disco').classList.toggle('montado', !!m);
  $('discoTitulo').textContent = m ? `TeleDisco (${m.letter}:)` : 'TeleDisco';
  $('discoSub').textContent = m ? t('unidade.montado') : (logado ? t('unidade.pronto') : t('unidade.desconectado'));
  $('discoUso').textContent = t('unidade.uso', { usado: fmt(s.stats.bytes) });
  $('btMontar').classList.toggle('oculto', !!m);
  $('btAbrir').classList.toggle('oculto', !m);
  $('btDesmontar').classList.toggle('oculto', !m);
  $('letra').disabled = !!m;
  const sel = $('letra');
  const letras = [...new Set([...(m ? [m.letter] : []), ...s.freeLetters])].sort();
  const atual = m ? m.letter : (sel.value || s.letter);
  if (sel.dataset.l !== letras.join()) {
    sel.innerHTML = letras.map((x) => `<option value="${x}">${x}:</option>`).join('');
    sel.dataset.l = letras.join();
  }
  sel.value = letras.includes(atual) ? atual : (letras.includes(s.letter) ? s.letter : letras[letras.length - 1] || '');
  $('nArq').textContent = num(s.stats.files);
  $('nPastas').textContent = num(s.stats.dirs);
  $('nUso').textContent = fmt(s.stats.bytes);
  $('nModo').textContent = m ? (m.mode === 'rclone' ? t('modo.completo') : t('modo.nativo')) : '—';
  $('avisoWinfsp').classList.toggle('oculto', s.winfsp);
  if (s.channel) $('nomeCanal').textContent = s.channel.title;
  $('contaApi').textContent = s.apiPropria ? t('api.usandoPropria', { id: s.apiPropria }) : s.hasApi ? t('api.usandoEmbutida') : '';
  const mi = s.miniaturas;
  $('infoMiniaturas').textContent = !mi || !mi.ligado ? t('opc.miniOff') : !s.mounted ? t('opc.miniEspera')
    : mi.total ? t('opc.miniProgresso', { feitos: num(mi.feitos), total: num(mi.total) }) + (mi.rodando ? t('opc.miniPreparando') : mi.feitos >= mi.total ? ' ✓' : '') : (mi.ativo ? t('opc.miniComecando') : '');
  $('infoPrevias').textContent = s.previas ? t('opc.previasUso', { usado: fmt(s.previas.bytes), limite: fmt(s.previas.limite), n: num(s.previas.arquivos) }) : (s.cachePreviasMB === 0 ? t('opc.previasDesligado') : '');
  if (pastaCacheEscolhida === undefined) $('infoPastaCache').textContent = s.pastaCache || '';
  renderCifra(s.cifra);

  const at = $('atividade');
  if (!s.activity.length) {
    at.innerHTML = '<p class="vazio"></p>';
    at.firstChild.textContent = t('transf.vazio');
  } else {
    at.innerHTML = '';
    for (const a of s.activity) {
      const pct = a.total ? Math.min(100, (a.done / a.total) * 100) : 0;
      const el = document.createElement('div');
      el.className = 'item';
      el.innerHTML = `<span class="tipo"></span><span class="nome"></span><span></span><div class="barra"><i style="width:${pct.toFixed(1)}%"></i></div>`;
      el.children[0].textContent = L.dict['act.' + a.type] ? t('act.' + a.type) : a.type;
      el.children[1].textContent = a.name;
      el.children[2].textContent = a.total ? `${fmt(a.done)} / ${fmt(a.total)}` : fmt(a.done);
      at.appendChild(el);
    }
  }
  const log = $('log');
  const fim = log.scrollTop + log.clientHeight >= log.scrollHeight - 10;
  log.textContent = s.log.join('\n');
  if (fim) log.scrollTop = log.scrollHeight;
}

// ---------- eventos ----------
document.querySelectorAll('.nav').forEach((b) => b.addEventListener('click', async () => {
  document.querySelectorAll('.nav').forEach((x) => x.classList.toggle('ativo', x === b));
  telaAtual = b.dataset.tela;
  if (telaAtual === 'opcoes') carregarOpcoes();
  if (telaAtual === 'sync' && !conversas) carregarConversas();
  if (estado) render(estado);
}));

$('lnkOriginal').onclick = (e) => { e.preventDefault(); api.abrirLink('original'); };

/**
 * Mesma regra do src/engine.js: em português, número sem "+" é tratado como do Brasil (+55).
 * Nos outros idiomas o código do país é obrigatório (+86, +1...), para o código não ir a outro país.
 */
function normalizaTelefone(p) {
  const s = String(p || '').trim();
  const temMais = s.startsWith('+') || s.startsWith('00');
  let d = s.replace(/[^0-9]/g, '');
  if (s.startsWith('00')) d = d.slice(2);
  if (!temMais) {
    if (L.lang !== 'pt-BR') return null;
    d = d.replace(/^0+/, ''); if (d.length === 10 || d.length === 11) d = '55' + d;
  }
  // Brasil: tira o 0 antes do DDD (+55 0 92 ...) e confere o formato
  if (d.startsWith('55')) {
    d = '55' + d.slice(2).replace(/^0+/, '');
    const resto = d.slice(2);
    if (resto.length !== 10 && resto.length !== 11) return null;
  }
  if (d.length < 8) return null;
  return '+' + d;
}

function previa() {
  const v = $('tel').value.trim();
  const n = normalizaTelefone(v);
  $('telPrevia').textContent = v ? (n ? t('login.codigoPara', { n }) : t('login.numeroIncompleto')) : '';
}
$('tel').addEventListener('input', previa);
document.querySelectorAll('.aba').forEach((b) => b.addEventListener('click', () => {
  aba = b.dataset.aba;
  document.querySelectorAll('.aba').forEach((x) => x.classList.toggle('ativo', x === b));
  if (aba === 'tel') { api.qrCancelar(); setTimeout(() => $('tel').focus(), 50); }
  else qrPedido = false; // volta a gerar o QR
  if (estado) render(estado);
}));
api.aoErro((m) => { toast(m, true); qrPedido = aba === 'qr'; setTimeout(() => { qrPedido = false; if (estado) render(estado); }, 5000); });
$('btCodigo').onclick = async () => {
  const r = await chamar($('btCodigo'), 'enviarCodigo', $('tel').value);
  if (r) { $('dicaCod').textContent = r.viaApp ? t('login.codigoViaApp') : t('login.codigoViaSms'); setTimeout(() => $('cod').focus(), 50); }
};
$('btVoltarTel').onclick = () => { aba = 'tel'; render({ ...estado, status: 'desconectado' }); };
$('btEntrar').onclick = async () => {
  const r = await chamar($('btEntrar'), 'entrar', $('cod').value);
  if (r && !r.needPassword) toast(t('toast.conectado'));
  if (r && r.needPassword) setTimeout(() => $('senha').focus(), 50);
};
$('btSenha').onclick = async () => {
  const r = await chamar($('btSenha'), 'senha', $('senha').value);
  $('senha').value = '';
  if (r) toast(t('toast.conectado'));
};
for (const [inp, bt] of [['tel', 'btCodigo'], ['cod', 'btEntrar'], ['senha', 'btSenha']]) {
  $(inp).addEventListener('keydown', (e) => { if (e.key === 'Enter') $(bt).click(); });
}

// ---------- chave da API do Telegram ----------
$('btAbrirApi').onclick = () => api.abrirLink('api');
$('lnkTrocarApi').onclick = (e) => {
  e.preventDefault();
  editandoApi = true;
  api.qrCancelar();
  $('apiId').value = (estado && estado.apiPropria) || '';
  $('apiHash').value = '';
  if (estado) render(estado);
  setTimeout(() => $('apiId').focus(), 50);
};
const voltarDoApi = () => { editandoApi = false; qrPedido = false; aba = 'qr'; if (estado) render(estado); };
$('btCancelarApi').onclick = voltarDoApi;
$('btSalvarApi').onclick = async () => {
  if (!(await chamar($('btSalvarApi'), 'definirApi', $('apiId').value, $('apiHash').value))) return;
  $('apiHash').value = '';
  toast(t('api.salva'));
  voltarDoApi(); // o QR Code começa sozinho com a chave nova
};
$('btLimparApi').onclick = async () => { if (await chamar($('btLimparApi'), 'limparApi')) voltarDoApi(); };
for (const id of ['apiId', 'apiHash']) $(id).addEventListener('keydown', (e) => { if (e.key === 'Enter') $('btSalvarApi').click(); });

$('btMontar').onclick = async () => {
  toast(t('toast.montando'));
  if (await chamar($('btMontar'), 'montar', $('letra').value)) toast(t('toast.montado'));
};
$('btAbrir').onclick = () => api.abrirUnidade();
$('btOutraConta').onclick = () => { qrPedido = false; api.pararReconexao(); };
$('btWinfsp').onclick = async () => { toast(t('toast.instalandoWinfsp')); if (await chamar($('btWinfsp'), 'instalarWinfsp')) toast(t('toast.winfspOk')); };
$('btDesmontar').onclick = () => chamar($('btDesmontar'), 'desmontar');
$('letra').addEventListener('focus', () => api.letras());

let pastaCacheEscolhida; // undefined = não mudou; '' = padrão
const modoEscolhido = () => (document.querySelector('input[name=modoEnvio]:checked') || {}).value || 'direto';
const atualizaModo = () => $('lblCache').classList.toggle('oculto', modoEscolhido() !== 'cache');
document.querySelectorAll('input[name=modoEnvio]').forEach((r) => r.addEventListener('change', atualizaModo));
async function carregarOpcoes() {
  const o = await chamar(null, 'opcoes');
  if (!o) return;
  $('optAutoMount').checked = o.autoMount;
  $('optAutoStart').checked = o.autoStart;
  $('optCache').value = o.cacheSizeGB;
  $('optMiniaturas').checked = o.miniaturas;
  document.querySelectorAll('input[name=modoEnvio]').forEach((r) => { r.checked = r.value === o.modoEnvio; });
  const sel = $('optPrevias');
  if (![...sel.options].some((x) => Number(x.value) === o.cachePreviasMB)) sel.add(new Option(`${o.cachePreviasMB} MB`, String(o.cachePreviasMB)));
  sel.value = String(o.cachePreviasMB);
  pastaCacheEscolhida = undefined;
  $('infoPastaCache').textContent = o.pastaCache;
  atualizaModo();
}
$('btPastaCache').onclick = async () => {
  const p = await chamar($('btPastaCache'), 'escolherPastaCache');
  if (p) { pastaCacheEscolhida = p; $('infoPastaCache').textContent = t('opc.cliqueSalvar', { p }); }
};
$('btPastaPadrao').onclick = () => { pastaCacheEscolhida = ''; $('infoPastaCache').textContent = t('opc.padraoCliqueSalvar'); };
$('btSalvarOpc').onclick = async () => {
  const o = { autoMount: $('optAutoMount').checked, autoStart: $('optAutoStart').checked, cacheSizeGB: Number($('optCache').value), miniaturas: $('optMiniaturas').checked, modoEnvio: modoEscolhido(), cachePreviasMB: Number($('optPrevias').value) };
  if (pastaCacheEscolhida !== undefined) o.pastaCache = pastaCacheEscolhida;
  const r = await chamar($('btSalvarOpc'), 'salvarOpcoes', o);
  if (!r) return;
  pastaCacheEscolhida = undefined;
  toast(r.remontar === 'feito' ? t('toast.opcSalvasRemontou') : r.remontar === 'depois' ? t('toast.opcSalvasDepois') : t('toast.opcSalvas'));
  carregarOpcoes();
};

// ---------- criptografia opcional ----------
function renderCifra(c) {
  if (!c) return;
  $('cifraNova').classList.toggle('oculto', c.existe);
  $('cifraDesbloq').classList.toggle('oculto', !c.precisaSenha);
  $('cifraAtiva').classList.toggle('oculto', !(c.existe && c.desbloqueada));
  if (document.activeElement !== $('optCifrar')) $('optCifrar').checked = c.ligado;
  $('cifraStatus').textContent = !c.existe ? t('cifra.stDesligada')
    : c.precisaSenha ? t('cifra.stPrecisaSenha')
    : c.ligado ? t('cifra.stLigada') : t('cifra.stDesligadaProx');
}
const limpaSenhas = () => ['cifraSenha1', 'cifraSenha2', 'cifraSenhaDesbloq', 'cifraAtual', 'cifraNova1', 'cifraNova2'].forEach((id) => { $(id).value = ''; });
$('btCifraLigar').onclick = async () => {
  if ($('cifraSenha1').value.length < 6) return toast(t('toast.senhaCurta'), true);
  if ($('cifraSenha1').value !== $('cifraSenha2').value) return toast(t('toast.senhasDiferentes'), true);
  if (!confirm(t('cifra.confirmar'))) return;
  if (await chamar($('btCifraLigar'), 'cifraLigar', $('cifraSenha1').value)) { limpaSenhas(); toast(t('toast.cifraLigada')); }
};
$('btCifraDesbloq').onclick = async () => {
  if (await chamar($('btCifraDesbloq'), 'cifraDesbloquear', $('cifraSenhaDesbloq').value)) { limpaSenhas(); toast(t('toast.senhaAceita')); }
};
$('optCifrar').onchange = async () => {
  const r = await chamar(null, $('optCifrar').checked ? 'cifraLigar' : 'cifraDesligar', '');
  if (r) toast($('optCifrar').checked ? t('toast.proximosCifrados') : t('toast.cifraDesligada'));
};
$('btCifraTrocar').onclick = async () => {
  if ($('cifraNova1').value !== $('cifraNova2').value) return toast(t('toast.senhasNovasDiferentes'), true);
  if (await chamar($('btCifraTrocar'), 'cifraTrocar', $('cifraAtual').value, $('cifraNova1').value)) { limpaSenhas(); toast(t('toast.senhaTrocada')); }
};
$('btBackup').onclick = async () => { if (await chamar($('btBackup'), 'backup')) toast(t('toast.indiceSalvo')); };
$('btDados').onclick = () => api.abrirDados();
$('btLimparPrevias').onclick = async () => { if (await chamar($('btLimparPrevias'), 'limparPrevias')) toast(t('toast.previasLimpas')); };
$('btSair').onclick = async () => {
  if (!confirm(t('conta.confirmarSair'))) return;
  await chamar($('btSair'), 'sair');
};

// ---------- sincronização ----------
let conversas = null;
function renderSync(sy) {
  if (!sy) return;
  const st = $('syncStatus');
  if (sy.rodando) {
    const p = sy.progresso;
    st.textContent = p ? t('sync.progresso', { conversa: p.conversa, vistos: num(p.vistos), novos: num(p.novos) }) : t('sync.sincronizando');
  } else if (sy.ultimo) st.textContent = t('sync.ultima', { quando: quando(sy.ultimo), n: sy.marcadas });
  else st.textContent = sy.marcadas ? t('sync.marcadas', { n: sy.marcadas }) : t('sync.aindaNao');
  $('syncBarra').classList.toggle('oculto', !sy.rodando);
  $('btSincronizar').disabled = !!sy.rodando;
  if (document.activeElement !== $('optSyncAuto')) $('optSyncAuto').checked = sy.auto;
  if (!agendaMexida) {
    $('syncModo').value = sy.modo;
    const si = $('syncIntervalo');
    if (![...si.options].some((x) => Number(x.value) === sy.intervaloMin)) si.add(new Option(rotuloIntervalo(sy.intervaloMin), String(sy.intervaloMin)));
    si.value = String(sy.intervaloMin);
    $('syncHorario').value = sy.horario;
    atualizaAgenda();
  }
  $('syncProxima').textContent = !sy.auto ? t('sync.autoOff') : !sy.marcadas ? t('sync.autoSemConversa') : sy.proxima ? t('sync.proxima', { quando: quando(Math.max(sy.proxima, Date.now())) }) : '';
  desenharPastas(sy.pastas || []);
}
let pastasAssin = '';
function desenharPastas(lista) {
  const assin = JSON.stringify(lista);
  if (assin === pastasAssin) return;
  pastasAssin = assin;
  const el = $('listaPastas');
  if (!lista.length) { el.innerHTML = '<p class="vazio"></p>'; el.firstChild.textContent = t('sync.pastasVazio'); return; }
  el.innerHTML = '';
  for (const p of lista) {
    const row = document.createElement('div');
    row.className = 'conv';
    row.innerHTML = '<span class="t"></span><span class="tag"></span>';
    row.querySelector('.t').textContent = p.path.slice(1) + (p.title && p.title !== p.path.slice(1) ? t('pasta.canal', { t: p.title }) : '');
    row.querySelector('.tag').textContent = p.apagado ? t('pasta.apagado') : p.off ? t('pasta.fora') : t('pasta.arquivos', { n: num(p.arquivos) });
    if (p.off && !p.apagado) {
      const b = document.createElement('button');
      b.className = 'sec'; b.textContent = t('pasta.trazer');
      b.onclick = async () => { if (await chamar(b, 'reativarPasta', p.chave)) toast(t('toast.pastaDeVolta')); };
      row.appendChild(b);
    }
    el.appendChild(row);
  }
}
// "Mensagens Salvas" é também o nome da pasta na unidade: só o texto mostrado é traduzido.
const tituloConversa = (c) => (c.kind === 'salvas' ? t('conv.salvas') : c.title);
const rotuloTipo = { salvas: 'conv.salvas', canal: 'conv.canal', grupo: 'conv.grupo' };
function desenharConversas() {
  const lista = $('listaConv');
  const f = $('filtroConv').value.trim().toLowerCase();
  lista.innerHTML = '';
  const visiveis = conversas.filter((c) => !f || c.title.toLowerCase().includes(f) || tituloConversa(c).toLowerCase().includes(f));
  if (!visiveis.length) { lista.innerHTML = '<p class="vazio"></p>'; lista.firstChild.textContent = t('conv.nenhuma'); return; }
  for (const c of visiveis) {
    const el = document.createElement('label');
    el.className = 'conv';
    el.innerHTML = '<input type="checkbox"><span class="t"></span><span class="tag"></span>';
    el.querySelector('input').checked = c.on;
    el.querySelector('input').onchange = (e) => { c.on = e.target.checked; };
    el.querySelector('.t').textContent = tituloConversa(c);
    el.querySelector('.tag').textContent = [rotuloTipo[c.kind] ? t(rotuloTipo[c.kind]) : '', c.kind !== 'salvas' && c.criador ? t('conv.seu') : '', c.jaSincronizada ? t('conv.sincronizada') : ''].filter(Boolean).join(' · ');
    lista.appendChild(el);
  }
}
async function carregarConversas() {
  $('listaConv').innerHTML = '<p class="vazio"></p>';
  $('listaConv').firstChild.textContent = t('conv.carregando');
  const r = await chamar(null, 'conversas');
  if (!r) { $('listaConv').firstChild.textContent = t('conv.falhou'); return; }
  conversas = r;
  desenharConversas();
}
const escolha = () => (conversas || []).map(({ key, title, kind, ref, on }) => ({ key, title, kind, ref, on }));
$('filtroConv').addEventListener('input', () => conversas && desenharConversas());
$('btMarcarMeus').onclick = () => { if (!conversas) return; conversas.forEach((c) => { c.on = c.kind === 'salvas' || c.criador; }); desenharConversas(); };
$('btDesmarcar').onclick = () => { if (!conversas) return; conversas.forEach((c) => { c.on = false; }); desenharConversas(); };
$('btSalvarConv').onclick = async () => { if (conversas && await chamar($('btSalvarConv'), 'salvarSync', { conversas: escolha() })) toast(t('toast.escolhaSalva')); };
$('optSyncAuto').onchange = () => chamar(null, 'salvarSync', { conversas: [], auto: $('optSyncAuto').checked });
let agendaMexida = false;
function atualizaAgenda() {
  $('lblIntervalo').classList.toggle('oculto', $('syncModo').value !== 'intervalo');
  $('lblHorario').classList.toggle('oculto', $('syncModo').value !== 'horario');
}
for (const id of ['syncModo', 'syncIntervalo', 'syncHorario']) $(id).addEventListener('input', () => { agendaMexida = true; atualizaAgenda(); });
$('btSalvarAgenda').onclick = async () => {
  const r = await chamar($('btSalvarAgenda'), 'salvarSync', { conversas: [], auto: $('optSyncAuto').checked, modo: $('syncModo').value, intervaloMin: Number($('syncIntervalo').value), horario: $('syncHorario').value });
  if (r) { agendaMexida = false; toast($('syncModo').value === 'horario' ? t('toast.agendaHorario', { h: $('syncHorario').value }) : t('toast.agendaSalva')); }
};
$('btSincronizar').onclick = async () => {
  if (conversas && !(await chamar($('btSincronizar'), 'salvarSync', { conversas: escolha() }))) return;
  if (conversas && !conversas.some((c) => c.on)) return toast(t('toast.marqueConversa'), true);
  if (await chamar($('btSincronizar'), 'sincronizar')) toast(t('toast.sincronizando'));
};
$('btBuscar').onclick = async () => {
  const r = await chamar($('btBuscar'), 'buscarMudancas');
  if (r !== null) toast(r === true ? t('toast.mudancasAplicadas') : t('toast.tudoIgual'));
};

api.aoMudarEstado(render);
// 1º o idioma (para não mostrar textos vazios), depois o estado
chamar(null, 'i18n')
  .then((info) => { if (info) aplicarIdioma(info); else document.body.classList.remove('i18n-pendente'); })
  .then(() => chamar(null, 'estado'))
  .then((s) => s && render(s));
