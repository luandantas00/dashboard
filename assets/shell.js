(function () {
'use strict';

const CFG = window.PAINEL_CONFIG;
const sb = window.supabase.createClient(CFG.url, CFG.anonKey, { auth: { persistSession: true, autoRefreshToken: true } });
const $ = (s, r) => (r || document).querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();

const ROTULO = { dono: 'Dono', admin: 'Empresário', gerente: 'Gerente', vendedor: 'Vendedor' };
const ABAS = [
  { id: 'empresas',  nome: 'Empresas',        papeis: ['dono'] },
  { id: 'ritmo',     nome: 'Ritmo Comercial', papeis: ['dono', 'admin', 'gerente'] },
  { id: 'meta',      nome: 'Minha Meta',      papeis: ['dono', 'admin', 'gerente', 'vendedor'] },
  { id: 'aparelhos', nome: 'Aparelhos e Chip', papeis: ['dono', 'admin'] },
  { id: 'receita',   nome: 'Receita',         papeis: ['dono', 'admin'] },
  { id: 'gerencial', nome: 'Indicadores Gerenciais', papeis: ['dono', 'admin'] },
  { id: 'dre', nome: 'DRE (prévia)', papeis: ['dono', 'admin'] },
  { id: 'validador', nome: 'Validador de Comissão', papeis: ['dono', 'admin'] },
  { id: 'comissao',  nome: 'Comissão e Meta', papeis: ['dono', 'admin', 'gerente'] },
  { id: 'classif',   nome: 'Classificação',   papeis: ['dono', 'admin'] },
  { id: 'simulador', nome: 'Simulador AA',    papeis: ['dono', 'admin'] },
  { id: 'cadastros', nome: 'Cadastros',       papeis: ['dono', 'admin', 'gerente'] },
  { id: 'dados',     nome: 'Importar dados',  papeis: ['dono', 'admin'] }
];
const ICONES = {'validador': '<path d="M9 12l2 2 4-4"/><path d="M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6z"/>', 'dre': '<path d="M5 3h14v18H5zM9 8h6M9 12h6M9 16h3"/>', 'gerencial': '<path d="M21 12A9 9 0 1 1 12 3v9z"/><path d="M15.5 3.6A9 9 0 0 1 20.4 8.5H15.5z"/>', 'classif': '<path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.3 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z"/>', 'empresas': '<path d="M4 21V7l8-4 8 4v14M9 21v-6h6v6M9 10h.01M15 10h.01"/>', 'ritmo': '<path d="M3 12h4l3-8 4 16 3-8h4"/>', 'meta': '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>', 'aparelhos': '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>', 'receita': '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', 'simulador': '<rect x="5" y="2.5" width="14" height="19" rx="2.5"/><path d="M8.5 7h7M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 16h.01M12 16h.01M15.5 16h.01"/>', 'comissao': '<path d="M19 5L5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>', 'cadastros': '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5M16 4.5a3.5 3.5 0 010 7M18 14.8c1.8.7 3 2.4 3.5 5.2"/>', 'dados': '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>'};
const icoSvg = id => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONES[id] || '') + '</svg>';
const PODE_CRIAR = { dono: ['admin', 'gerente', 'vendedor'], admin: ['admin', 'gerente', 'vendedor'], gerente: ['vendedor'] };

const S = { empresa: null, empresas: [], me: null, lojas: [], titulo: 'Painel Comercial', aba: null, aparelhos: null, ritmoTxt: null };
const gestao = () => S.me && (S.me.papel === 'dono' || S.me.papel === 'admin');
const empId = () => S.me ? (S.me.papel === 'dono' ? (S.empresa ? S.empresa.id : null) : S.me.empresa_id) : null;
const lerLocal = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const gravarLocal = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } };

/* ====================== mensagens de erro ====================== */
function msgErro(e) {
  const m = String((e && (e.message || e.error_description)) || e || '');
  if (/invalid login/i.test(m)) return 'E-mail ou senha incorretos.';
  if (/email not confirmed/i.test(m)) return 'E-mail ainda não confirmado.';
  if (/rate limit|too many/i.test(m)) return 'Muitas tentativas. Aguarde um pouco e tente de novo.';
  if (/Failed to fetch|NetworkError|network/i.test(m)) return 'Sem conexão com o servidor. Verifique a internet.';
  if (/row-level security|violates row/i.test(m)) return 'Seu perfil não tem permissão para essa ação.';
  return m || 'Algo deu errado.';
}

/* ====================== login / sessão ====================== */
function mostrar(tela) {
  $('#telaSenha').hidden = tela !== 'senha';
  $('#telaLogin').hidden = tela !== 'login';
  $('#telaApp').hidden = tela !== 'app';
}

async function iniciar() {
  const qs = new URLSearchParams(location.search), tk = qs.get('token'), tp = qs.get('tipo');
  if (tk && (tp === 'invite' || tp === 'recovery')) {
    history.replaceState(null, '', location.pathname + location.hash);
    await sb.auth.signOut().catch(() => { });
    const { error } = await sb.auth.verifyOtp({ token_hash: tk, type: tp });
    if (error) { await carregarTituloPublico(); mostrar('login'); $('#lgMsg').textContent = 'Este link expirou ou já foi usado. Peça um novo a quem cadastrou o seu acesso.'; }
    else { mostrar('senha'); }
    sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT') { limparEstado(); mostrar('login'); } });
    return;
  }
  const { data } = await sb.auth.getSession();
  if (data.session) await entrarNoApp(); else { await carregarTituloPublico(); mostrar('login'); }
  sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT') { limparEstado(); mostrar('login'); } });
}
async function carregarTituloPublico() { document.title = S.titulo; document.querySelectorAll('.js-titulo').forEach(el => { el.textContent = S.titulo; }); }

$('#formSenha').addEventListener('submit', async (e) => {
  e.preventDefault();
  const m = $('#snMsg'), a = $('#snSenha').value, b = $('#snSenha2').value; m.className = 'msg';
  if (a.length < 8) { m.textContent = 'A senha precisa ter ao menos 8 caracteres.'; return; }
  if (a !== b) { m.textContent = 'As duas senhas não são iguais.'; return; }
  $('#btnSenha').disabled = true;
  const { error } = await sb.auth.updateUser({ password: a });
  $('#btnSenha').disabled = false;
  if (error) { m.textContent = msgErro(error); return; }
  $('#snSenha').value = ''; $('#snSenha2').value = '';
  await entrarNoApp();
});
$('#formLogin').addEventListener('submit', async (e) => {
  e.preventDefault();
  const b = $('#btnEntrar'), m = $('#lgMsg'); m.textContent = ''; m.className = 'msg';
  b.disabled = true; b.textContent = 'Entrando…';
  const { error } = await sb.auth.signInWithPassword({ email: $('#lgEmail').value.trim(), password: $('#lgSenha').value });
  b.disabled = false; b.textContent = 'Entrar';
  if (error) { m.textContent = msgErro(error); return; }
  $('#lgSenha').value = '';
  await entrarNoApp();
});

function limparEstado() { S.me = null; S.empresa = null; S.empresas = []; S.lojas = []; S.aparelhos = null; S.ritmoTxt = null; $('#palco').innerHTML = ''; }

async function entrarNoApp() {
  const { data: u } = await sb.auth.getUser();
  if (!u || !u.user) { mostrar('login'); return; }
  const { data: perfil, error } = await sb.from('profiles').select('*').eq('id', u.user.id).maybeSingle();
  if (error || !perfil || !perfil.ativo) {
    mostrar('app');
    $('#abas').innerHTML = ''; $('#uNome').textContent = u.user.email; $('#uPapel').textContent = 'sem acesso';
    $('#btnEditarTitulo').hidden = true;
    $('#palco').innerHTML = '<div class="aviso"><h2>Acesso não liberado</h2><p>Seu login existe, mas ainda não foi liberado (ou foi desativado). Fale com quem cadastrou o seu acesso.</p></div>';
    return;
  }
  S.me = perfil;
  if (perfil.papel === 'dono') {
    const { data: emps } = await sb.from('empresas').select('*').order('nome');
    S.empresas = emps || [];
    const salvo = lerLocal('painel_empresa');
    S.empresa = S.empresas.find(x => x.id === salvo) || S.empresas[0] || null;
  }
  await carregarEmpresa();
  pintarTopo();
  mostrar('app');
  const abas = abasVisiveis();
  const alvo = (location.hash || '').replace('#/', '');
  irPara(abas.some(a => a.id === alvo) ? alvo : abas[0].id);
}
async function carregarEmpresa() {
  const eid = empId();
  if (S.mobile == null) S.mobile = await texto('assets/tema/mobile.css').catch(() => '');   // visual do celular, injetado em todos os módulos (só vale até 700px)
  if (S.harmonia == null) S.harmonia = await texto('assets/tema/harmonia.css').catch(() => '');   // paleta única, injetada em todos os módulos
  S.titulo = 'Painel Comercial'; S.lojas = []; S.diasUteis = {};
  if (eid) {
    const [lj, cf, du] = await Promise.all([
      sb.from('lojas').select('*').eq('empresa_id', eid).order('nome'),
      sb.from('app_config').select('valor').eq('empresa_id', eid).eq('chave', 'titulo').maybeSingle(),
      sb.from('app_config').select('valor').eq('empresa_id', eid).eq('chave', 'dias_uteis').maybeSingle()
    ]);
    S.lojas = lj.data || [];
    S.diasUteis = (du.data && du.data.valor && du.data.valor.ov) || {};
    if (cf.data && cf.data.valor && cf.data.valor.texto) S.titulo = cf.data.valor.texto;
    else if (S.me.papel === 'dono' && S.empresa) S.titulo = S.empresa.nome;
  }
  S.me.loja = S.lojas.find(l => l.id === S.me.loja_id) || null;
  S.aparelhos = null; S.ritmoTxt = null; S.modelos = null;
}
async function trocarEmpresa(id) {
  const e = S.empresas.find(x => x.id === id); if (!e) return;
  S.empresa = e; gravarLocal('painel_empresa', id);
  await carregarEmpresa(); pintarTopo();
  const abas = abasVisiveis(); irPara(abas.some(a => a.id === S.aba) ? S.aba : abas[0].id);
}

function abasVisiveis() { return ABAS.filter(a => a.papeis.includes(S.me.papel) && (S.me.papel !== 'dono' || S.empresa || a.id === 'empresas')); }

function pintarTopo() {
  setTimeout(() => { const t = document.querySelector('.topo'); if (t) document.documentElement.style.setProperty('--topoH', t.offsetHeight + 'px'); }, 0);
  $('#tituloTxt').textContent = S.titulo; document.title = S.titulo;
  $('#btnEditarTitulo').hidden = !gestao();
  $('#uNome').textContent = S.me.nome || S.me.email;
  $('#uPapel').textContent = ROTULO[S.me.papel] + (S.me.loja ? ' · ' + S.me.loja.nome : '');
  const eb = $('#empBox');
  if (S.me.papel === 'dono' && S.empresas.length) {
    eb.hidden = false;
    eb.innerHTML = `<label for="selEmp">Empresa</label><select id="selEmp">${S.empresas.map(x => `<option value="${x.id}"${S.empresa && x.id === S.empresa.id ? ' selected' : ''}>${esc(x.nome)}</option>`).join('')}</select>`;
  } else { eb.hidden = true; eb.innerHTML = ''; }
  const GRP = { empresas: 'Plataforma', ritmo: 'Acompanhamento', meta: 'Acompanhamento', aparelhos: 'Acompanhamento', receita: 'Acompanhamento', gerencial: 'Acompanhamento', dre: 'Acompanhamento', validador: 'Acompanhamento', comissao: 'Acompanhamento', classif: 'Acompanhamento', simulador: 'Acompanhamento', cadastros: 'Gestão', dados: 'Gestão' };
  let grpAnt = '';
  $('#abas').innerHTML = abasVisiveis().map(a => { const g = GRP[a.id] || ''; const cab = (g && g !== grpAnt) ? `<div class="menu-grp">${g}</div>` : ''; grpAnt = g || grpAnt; return cab + `<button class="aba" data-aba="${a.id}"><span class="ico">${icoSvg(a.id)}</span><span class="rot">${esc(a.nome)}</span></button>`; }).join('');
  if (gestao() && S.empresa !== undefined && empId()) $('#abas').insertAdjacentHTML('beforeend', `<button class="aba" data-acao="dias"><span class="ico"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg></span><span class="rot">Dias úteis</span></button>`);
  const nm = S.me.nome || S.me.email || '', ini = nm.replace(/@.*/, '').split(/[\s._-]+/).filter(Boolean).slice(0, 2).map(x => x[0].toUpperCase()).join('') || '?';
  pintarBarraInf();
  $('#menuUser').innerHTML = `<span class="av">${esc(ini)}</span><span class="mu-t"><b>${esc(nm)}</b><small>${esc(ROTULO[S.me.papel] + (S.me.loja ? ' · ' + S.me.loja.nome : ''))}</small></span>`;
}
$('#abas').addEventListener('click', e => {
  const sb2 = e.target.closest('.sub'); if (sb2) { fecharMenu(); return irSub(+sb2.dataset.i); }
  const b = e.target.closest('.aba'); if (!b) return;
  if (b.dataset.acao === 'dias') { fecharMenu(); return abrirDias(); }
  if (b.dataset.aba === S.aba && b.classList.contains('tem-subs')) { S.subsFechado = !S.subsFechado; return pintarSubs(); }   // clicar no módulo aberto recolhe/expande os subitens
  fecharMenu(); irPara(b.dataset.aba);
});
$('#empBox').addEventListener('change', e => { if (e.target.id === 'selEmp') { fecharMenu(); trocarEmpresa(e.target.value); } });
function fecharMenu() { $('#menu').classList.remove('aberto'); $('#menuVeu').hidden = true; }
$('#btnMenu').addEventListener('click', () => { const a = $('#menu').classList.toggle('aberto'); $('#menuVeu').hidden = !a; });
$('#menuVeu').addEventListener('click', fecharMenu);
window.addEventListener('hashchange', () => { const id = location.hash.replace('#/', ''); if (S.me && id !== S.aba && abasVisiveis().some(a => a.id === id)) irPara(id); });
function aplicarTema(t) {
  document.documentElement.setAttribute('data-theme', t);
  try { localStorage.setItem('painel_tema', t); } catch (e) { }
  const b = $('#btnTema'); if (b) b.textContent = t === 'light' ? '☾ Escuro' : '☀ Claro';
  const f = document.querySelector('#palco iframe');
  try { if (f && f.contentDocument) f.contentDocument.documentElement.setAttribute('data-theme', t); } catch (e) { }
}
aplicarTema(document.documentElement.getAttribute('data-theme') || 'light');
$('#btnTema').addEventListener('click', () => aplicarTema(document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light'));
$('#btnSair').addEventListener('click', async () => { await sb.auth.signOut(); });

/* ====================== título ====================== */
$('#btnEditarTitulo').addEventListener('click', () => {
  $('#tituloTxt').hidden = true; $('#btnEditarTitulo').hidden = true; $('#formTitulo').hidden = false;
  $('#inpTitulo').value = S.titulo; $('#inpTitulo').focus(); $('#inpTitulo').select();
});
function fecharTitulo() { $('#formTitulo').hidden = true; $('#tituloTxt').hidden = false; $('#btnEditarTitulo').hidden = !gestao(); }
$('#btnCancTitulo').addEventListener('click', fecharTitulo);
$('#formTitulo').addEventListener('submit', async (e) => {
  e.preventDefault();
  const t = $('#inpTitulo').value.trim(); if (!t) return;
  const { error } = await sb.from('app_config').upsert({ empresa_id: empId(), chave: 'titulo', valor: { texto: t }, atualizado_em: new Date().toISOString() }, { onConflict: 'empresa_id,chave' });
  if (error) { alert('Não consegui salvar o título: ' + msgErro(error)); return; }
  S.titulo = t; $('#tituloTxt').textContent = t; document.title = t; fecharTitulo();
});

/* ====================== minha conta ====================== */
$('#btnConta').addEventListener('click', () => {
  $('#contaInfo').textContent = (S.me.email || '') + ' — ' + ROTULO[S.me.papel] + (S.me.loja ? ' · ' + S.me.loja.nome : '');
  $('#contaMsg').textContent = ''; $('#novaSenha').value = ''; $('#dlgConta').showModal();
});
$('#btnFecharConta').addEventListener('click', () => $('#dlgConta').close());
$('#formConta').addEventListener('submit', async (e) => {
  e.preventDefault();
  const m = $('#contaMsg'), s = $('#novaSenha').value;
  if (s.length < 8) { m.className = 'msg'; m.textContent = 'A senha precisa ter ao menos 8 caracteres.'; return; }
  const { error } = await sb.auth.updateUser({ password: s });
  if (error) { m.className = 'msg'; m.textContent = msgErro(error); return; }
  m.className = 'msg ok'; m.textContent = 'Senha alterada.'; $('#novaSenha').value = '';
});

/* ====================== navegação ====================== */
function irPara(id) {
  if (S._unligSub) { S._unligSub(); S._unligSub = null; }
  if (id !== S.aba) { S.subsFechado = false; S.subs = []; }
  pintarSubs();
  S.aba = id; location.hash = '#/' + id;
  document.querySelectorAll('.aba').forEach(b => b.toggleAttribute('aria-current', b.dataset.aba === id));
  document.querySelectorAll('.aba').forEach(b => { if (b.dataset.aba === id) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  pintarBarraInf(); pintarSubBarra();
  { const ab = ABAS.find(x => x.id === id), cr = $('#crumb'); if (cr) cr.textContent = ab ? ab.nome : ''; }
  const p = $('#palco'); p.innerHTML = '';
  if (S._cadH) { p.removeEventListener('click', S._cadH); S._cadH = null; }
  if (S._empH) { p.removeEventListener('click', S._empH); S._empH = null; }
  if (id === 'ritmo' || id === 'meta') return abrirRitmo(id);
  if (id === 'aparelhos') return abrirAparelhos();
  if (id === 'empresas') return abrirEmpresas();
  if (id === 'receita') return abrirReceita();
  if (id === 'gerencial') return abrirGerencial();
  if (id === 'dre') return abrirDre();
  if (id === 'validador') return abrirValidador();
  if (id === 'comissao') return abrirComissao();
  if (id === 'classif') return abrirClassif();
  if (id === 'simulador') return abrirSimulador();
  if (id === 'cadastros') return abrirCadastros();
  if (id === 'dados') return abrirDados();
}
function aviso(titulo, texto) { $('#palco').innerHTML = `<div class="aviso"><h2>${esc(titulo)}</h2><p>${texto}</p></div>`; }
function carregando() { $('#palco').innerHTML = '<div class="aviso"><p>Carregando…</p></div>'; }

/* ====================== apps (iframe) ====================== */
async function lerDataset(chave) {
  const { data, error } = await sb.from('datasets').select('payload').eq('empresa_id', empId()).eq('chave', chave).maybeSingle();
  if (error) throw error;
  return data ? data.payload : null;
}
async function texto(url) {
  const r = await fetch(url + '?v=' + encodeURIComponent(CFG.versao)); if (!r.ok) throw new Error('Não encontrei ' + url);
  return r.text();
}
const jsonSeguro = o => JSON.stringify(o).replace(/<\//g, '<\\/');

async function cssTema(app) {
  try { return (await texto('assets/tema/base.css')) + (await texto('assets/tema/' + app + '.css')); } catch (e) { return ''; }
}
/* calendário de dias úteis ÚNICO: seg–sex = 1, sábado = 0,5, domingo e feriado = 0; ajustes manuais (ov) valem por cima */
function duSrc(ov) {
  return `window.DU=(function(OV){
  var p2=function(n){return (n<10?'0':'')+n};
  var FIX=[[1,1],[4,21],[5,1],[7,2],[9,7],[10,12],[11,2],[11,15],[11,20],[12,25]],fc={};
  function fer(y){if(fc[y])return fc[y];var S={};FIX.forEach(function(x){S[y+'-'+p2(x[0])+'-'+p2(x[1])]=1});
    var a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,mm=Math.floor((a+11*h+22*l)/451),
      mo=Math.floor((h+l-7*mm+114)/31),dd=((h+l-7*mm+114)%31)+1,sx=new Date(y,mo-1,dd-2);
    S[sx.getFullYear()+'-'+p2(sx.getMonth()+1)+'-'+p2(sx.getDate())]=1;return fc[y]=S}
  function key(y,m,d){return y+'-'+p2(m)+'-'+p2(d)}
  function feriado(y,m,d){return !!fer(y)[key(y,m,d)]}
  function auto(y,m,d){var w=new Date(y,m-1,d).getDay();if(w===0||feriado(y,m,d))return 0;return w===6?0.5:1}
  function peso(y,m,d){var k=key(y,m,d);return OV[k]!==undefined?OV[k]:auto(y,m,d)}
  function soma(y,m,a,b){var n=0;for(var d=a;d<=b;d++)n+=peso(y,m,d);return n}
  function fmt(n){return (Math.round(n*10)/10).toString().replace('.',',')}
  return {peso:peso,auto:auto,soma:soma,feriado:feriado,key:key,fmt:fmt,ov:OV,manual:Object.keys(OV).length>0};
})(${jsonSeguro(ov || {})});
`;
}
function montarDoc(html, prelude, css) {
  prelude = duSrc(S.diasUteis) + (prelude || '');
  const corpo = html.replace(/<\/body>\s*<\/html>\s*$/i, '');
  return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">' +
    '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap">' +
    '<script>try{document.documentElement.setAttribute("data-theme",parent.document.documentElement.getAttribute("data-theme")||"light")}catch(e){document.documentElement.setAttribute("data-theme","light")}<\/script>' +
    '<style>' + css + (S.harmonia || '') + (S.mobile || '') + SEM_ROLAGEM_CSS + '</style><script>' + prelude + '<\/script></head><body>' + corpo + '<script>' + SEM_ROLAGEM_JS + '<\/script></body></html>';
}
/* nenhuma rolagem para o lado dentro dos painéis: tabela larga primeiro se compacta, depois vira cartões */
const SEM_ROLAGEM_CSS = `
[data-sub-nav]{display:none!important}
html body .tabs,html body .rolo,html body .radios,html body .jump,html body .frow{flex-wrap:wrap!important;overflow:visible!important;max-width:100%!important}
html body .radios>*,html body .rolo>*{max-width:100%!important;min-width:0!important}
html body .chartbox{overflow:visible!important;max-width:100%}
html body .chartbox svg,html body svg[viewBox]{max-width:100%!important;min-width:0!important;height:auto!important}
table.compacta th,table.compacta td{white-space:normal!important;padding:7px 6px!important;font-size:12px!important;min-width:0!important;max-width:none!important}
table.vira-cartao,table.vira-cartao tbody{display:block!important;width:100%!important;min-width:0!important}
table.vira-cartao thead{display:none!important}
table.vira-cartao tr{display:block!important;border:1px solid rgba(128,128,128,.28)!important;border-radius:12px;margin:8px 0;padding:6px 4px;background:transparent}
table.vira-cartao td,table.vira-cartao th{display:flex!important;justify-content:space-between;align-items:center;gap:12px;text-align:right!important;border:0!important;padding:5px 10px!important;position:static!important;white-space:normal!important;min-width:0!important;max-width:none!important;width:auto!important;box-shadow:none!important}
table.vira-cartao td::before{content:attr(data-l);flex:none;max-width:46%;font-size:11px;letter-spacing:.05em;text-transform:uppercase;opacity:.65;text-align:left;font-weight:600}
table.vira-cartao td:first-child{justify-content:flex-start;text-align:left!important;font-weight:700;font-size:1.05em}
table.vira-cartao td:first-child::before{display:none}
table.vira-cartao tr.khr,table.vira-cartao tr.dv2{border:0!important}
`;
const SEM_ROLAGEM_JS = `(function(){
  var raf=0;
  function dono(t){var e=t.parentElement;while(e&&e!==document.body){var o=getComputedStyle(e).overflowX;if(e.hasAttribute('data-sr')||o==='auto'||o==='scroll'){e.setAttribute('data-sr','1');return e;}e=e.parentElement;}return null;}
  function estoura(w){return w.scrollWidth>w.clientWidth+1;}
  function rotular(t){var hs=[];var hr=t.querySelectorAll('thead tr');if(hr.length){var ths=hr[hr.length-1].children;for(var i=0;i<ths.length;i++){var n=+ths[i].getAttribute('colspan')||1;for(var k=0;k<n;k++)hs.push(ths[i].textContent.trim());}}
    t.querySelectorAll('tbody tr').forEach(function(tr){var c=0;for(var j=0;j<tr.children.length;j++){var td=tr.children[j];td.setAttribute('data-l',hs[c]||'');c+=(+td.getAttribute('colspan')||1);}});}
  function ajusta(){document.querySelectorAll('table').forEach(function(t){var w=dono(t);if(!w)return;t.classList.remove('vira-cartao','compacta');
      w.style.setProperty('min-width','0','important');w.style.setProperty('max-width','100%','important');var ok=!estoura(w);w.style.setProperty('overflow','visible','important');w.style.setProperty('max-height','none','important');if(ok)return;t.classList.add('compacta');if(!estoura(w))return;rotular(t);t.classList.add('vira-cartao');});}
  function agenda(){cancelAnimationFrame(raf);raf=requestAnimationFrame(ajusta);}
  new MutationObserver(agenda).observe(document.body,{childList:true,subtree:true,characterData:true});
  window.addEventListener('resize',agenda);agenda();
})();`;
function colocarIframe(doc) {
  if (S._unlig) { S._unlig(); S._unlig = null; }
  const f = document.createElement('iframe');
  f.setAttribute('title', 'Painel'); f.srcdoc = doc;
  $('#palco').innerHTML = ''; $('#palco').appendChild(f);
  f.addEventListener('load', () => { ligarAltura(f); ligarSubitens(f); });
}

/* ====================== subitens do menu ======================
   Cada app marca com data-sub-nav a barra de abas que antes aparecia dentro dele; o shell lê os botões dessa barra,
   mostra como subitens logo abaixo do módulo no menu e, ao clicar, aciona o botão original (que fica escondido pelo CSS).
   Atributos opcionais da barra: data-sub-antes="<seletor do botão que precisa estar ativo/clicado primeiro>" e
   data-sub-acao (botões que só levam até um ponto da página, nunca aparecem como ativos) e
   data-sub-filho (subitem recuado, só aparece enquanto o botão de data-sub-antes estiver ativo).
   Para ter subitens num app novo: basta marcar a barra com data-sub-nav. */
const subAtivo = b => b.getAttribute('aria-pressed') === 'true' || b.getAttribute('aria-selected') === 'true';
function lerSubitens(d) {
  const out = [];
  d.querySelectorAll('[data-sub-nav]').forEach(bar => {
    if (bar.closest('[hidden]')) return;
    const acao = bar.hasAttribute('data-sub-acao'), antes = bar.dataset.subAntes ? d.querySelector(bar.dataset.subAntes) : null, filho = bar.hasAttribute('data-sub-filho');
    if (filho && !(antes && subAtivo(antes))) return;
    bar.querySelectorAll('button').forEach(b => {
      const nome = (b.textContent || '').trim(); if (!nome || b.hidden || b.disabled) return;
      out.push({ b, nome, filho, antes, ativo: !acao && subAtivo(b) });
    });
  });
  return out;
}

/* ====================== celular: barra inferior e faixa de subitens ======================
   Só aparecem até 700px (CSS). Atalhos fixos: BARRA_FIXOS (os que o perfil não enxerga são trocados pelos próximos
   módulos visíveis); o 5º botão "Mais" abre o menu lateral completo. Para trocar os atalhos, edite BARRA_FIXOS. */
const BARRA_FIXOS = ['ritmo', 'receita', 'comissao', 'gerencial'];
const BARRA_ROT = { ritmo: 'Ritmo', meta: 'Meta', aparelhos: 'Aparelhos', receita: 'Receita', gerencial: 'Gerenciais', dre: 'DRE', validador: 'Validador', comissao: 'Comissão', classif: 'Classif.', simulador: 'Simulador', cadastros: 'Cadastros', dados: 'Dados', empresas: 'Empresas' };
function pintarBarraInf() {
  const bar = $('#barraInf'); if (!bar) return;
  const vis = abasVisiveis().map(a => a.id);
  const ids = BARRA_FIXOS.filter(x => vis.includes(x));
  vis.forEach(x => { if (ids.length < 4 && !ids.includes(x)) ids.push(x); });
  bar.innerHTML = ids.map(id => `<button class="bi" data-aba="${id}"${id === S.aba ? ' aria-current="page"' : ''}><span class="bi-ico">${icoSvg(id)}</span><span class="bi-rot">${esc(BARRA_ROT[id] || id)}</span></button>`).join('') +
    `<button class="bi" data-mais="1"${S.aba && !ids.includes(S.aba) ? ' aria-current="page"' : ''}><span class="bi-ico"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg></span><span class="bi-rot">Mais</span></button>`;
  bar.dataset.ids = ids.join(',');
}
$('#barraInf').addEventListener('click', e => {
  const b = e.target.closest('.bi'); if (!b) return;
  if (b.dataset.mais) { $('#menu').classList.add('aberto'); $('#menuVeu').hidden = false; return; }
  if (b.dataset.aba === S.aba) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
  fecharMenu(); irPara(b.dataset.aba);
});
$('#subBarra').addEventListener('click', e => {
  const b = e.target.closest('button[data-i]'); if (b) irSub(+b.dataset.i);
});
document.querySelector('.menu-acoes').addEventListener('click', e => {
  const b = e.target.closest('[data-ir]'); if (!b) return; fecharMenu();
  $(b.dataset.ir === 'conta' ? '#btnConta' : '#btnSair').click();
});
function pintarSubBarra() {
  const sb = $('#subBarra'); if (!sb) return;
  const it = S.subs || [];
  if (!it.length) { sb.hidden = true; sb.innerHTML = ''; return; }
  sb.hidden = false;
  const filhoAtivo = it.some(x => x.filho && x.ativo);
  sb.innerHTML = it.map((x, i) => `<button data-i="${i}"${x.filho ? ' class="filho"' : (filhoAtivo && x.ativo ? ' class="pai"' : '')}${x.ativo ? ' aria-current="true"' : ''}>${esc(x.nome)}</button>`).join('');
  const at = sb.querySelector('[aria-current]'); if (at) at.scrollIntoView({ inline: 'center', block: 'nearest' });
  const t = document.querySelector('.topo'); if (t) document.documentElement.style.setProperty('--topoH', t.offsetHeight + 'px');
}
function pintarSubs() {
  pintarSubBarra(); pintarBarraInf();
  document.querySelectorAll('#abas .subs').forEach(x => x.remove());
  document.querySelectorAll('#abas .aba').forEach(x => { x.classList.remove('tem-subs'); x.removeAttribute('aria-expanded'); });
  const it = S.subs || [], mod = document.querySelector('#abas .aba[data-aba="' + S.aba + '"]');
  if (!mod || !it.length) return;
  mod.classList.add('tem-subs'); mod.setAttribute('aria-expanded', String(!S.subsFechado));
  if (S.subsFechado) return;
  mod.insertAdjacentHTML('afterend', '<div class="subs" role="group" aria-label="Seções de ' + esc(mod.textContent) + '">' +
    it.map((x, i) => `<button class="sub${x.filho ? ' filho' : ''}" data-i="${i}"${x.ativo ? ' aria-current="true"' : ''}><span>${esc(x.nome)}</span></button>`).join('') + '</div>');
}
function ligarSubitens(f) {
  if (S._unligSub) { S._unligSub(); S._unligSub = null; }
  let d; try { d = f.contentDocument; } catch (e) { return; }
  if (!d || !d.body) return;
  S._subDoc = d;
  let sig = '', t = 0;
  const atualiza = () => {
    S.subs = lerSubitens(d).map(x => ({ nome: x.nome, filho: x.filho, ativo: x.ativo }));
    const nova = S.subs.map(x => x.nome + (x.filho ? '>' : '') + (x.ativo ? '*' : '')).join('|');
    if (nova !== sig) { sig = nova; pintarSubs(); }
  };
  const agenda = () => { clearTimeout(t); t = setTimeout(atualiza, 120); };
  const mo = new MutationObserver(agenda);
  mo.observe(d.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-pressed', 'aria-selected', 'hidden'] });
  atualiza();
  S._unligSub = () => { mo.disconnect(); clearTimeout(t); S.subs = null; S._subDoc = null; };
}
function irSub(i) {
  const d = S._subDoc; if (!d) return;
  const alvo = lerSubitens(d)[i]; if (!alvo) return;
  if (alvo.antes && !subAtivo(alvo.antes)) alvo.antes.click();
  const novo = lerSubitens(d).find(x => x.nome === alvo.nome && x.filho === alvo.filho) || alvo;
  novo.b.click();
  const f = document.querySelector('#palco iframe'); if (f) window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* o painel cresce até o tamanho do conteúdo: a única rolagem é a da página */
function ligarAltura(f) {
  let d; try { d = f.contentDocument; } catch (e) { return; }
  if (!d || !d.documentElement) return;
  const st = d.createElement('style');
  st.textContent = 'html,body{height:auto!important;min-height:0!important;overflow-y:hidden!important}';
  d.head.appendChild(st);
  const topoH = () => { const t = document.querySelector('.topo'); return t ? t.offsetHeight : 0; };
  /* estabilidade no celular: a altura da janela muda quando a barra do navegador some/aparece ao rolar; usamos a maior altura já vista,
     assim o painel não "treme" (não redimensiona a cada rolagem) */
  S._hmax = Math.max(S._hmax || 0, window.innerHeight);
  const piso = () => { S._hmax = Math.max(S._hmax, window.innerHeight); return Math.max(300, S._hmax - topoH()); };
  const vars = () => {
    const r = f.getBoundingClientRect(), root = d.documentElement;
    root.style.setProperty('--vt', Math.max(0, topoH() - r.top) + 'px');
    root.style.setProperty('--vb', Math.max(0, window.innerHeight - r.top) + 'px');
  };
  let raf = 0;
  const ajusta = () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      const h = Math.max(Math.ceil(d.documentElement.getBoundingClientRect().height), d.body ? d.body.offsetHeight : 0, piso());
      if (Math.abs(h - f.offsetHeight) > 1) f.style.height = h + 'px';
      vars();
    });
  };
  try {
    const w = f.contentWindow;
    const ir = (y, suave) => window.scrollTo({ top: f.getBoundingClientRect().top + window.scrollY - topoH() + (y || 0), behavior: suave ? 'smooth' : 'auto' });
    w.scrollTo = w.scroll = function (a, b) { if (a && typeof a === 'object') ir(a.top, a.behavior === 'smooth'); else ir(b, false); };
  } catch (e) { }
  const ro = new ResizeObserver(ajusta); ro.observe(d.documentElement); if (d.body) ro.observe(d.body);
  const mo = new MutationObserver(ajusta); mo.observe(d.body || d.documentElement, { childList: true, subtree: true, attributes: true });
  let _lastW = window.innerWidth;
  const onResize = () => { if (window.innerWidth === _lastW) { vars(); return; } _lastW = window.innerWidth; S._hmax = window.innerHeight; ajusta(); };   // só reajusta se a LARGURA mudou (girar o celular); mudança só de altura é a barra do navegador
  window.addEventListener('scroll', vars, { passive: true }); window.addEventListener('resize', onResize);
  S._unlig = () => { ro.disconnect(); mo.disconnect(); window.removeEventListener('scroll', vars); window.removeEventListener('resize', onResize); };
  ajusta();
}

async function abrirRitmo(visao) {
  carregando();
  try {
    const chave = gestao() ? 'ritmo' : 'ritmo:' + S.me.loja_id;
    const payload = await lerDataset(chave);
    if (!payload || !payload.recs || !payload.recs.length) {
      return aviso('Ainda sem dados', gestao()
        ? 'Nenhuma base do Ritmo Comercial foi carregada. Vá em <b>Importar dados</b> para carregar.'
        : 'A gestão ainda não publicou os dados da sua loja.');
    }
    S.ritmoTxt = JSON.stringify(payload);
    S.ritmoCfg = (await lerDataset(gestao() ? 'ritmo-cfg' : 'ritmo-cfg:' + S.me.loja_id)) || {};
    const p = visao === 'meta' ? 'vendedor' : 'ritmo';
    const prelude = `(function(){
      function run(){var ok,er;var o={withSuccessHandler:function(f){ok=f;return o;},withFailureHandler:function(f){er=f;return o;}};
        ['lerBase','salvarBase'].forEach(function(n){o[n]=function(){var a=[].slice.call(arguments);
          Promise.resolve().then(function(){return parent.__painel[n].apply(null,a);}).then(function(v){if(ok)ok(v);},function(e){if(er)er(e);});};});return o;}
      window.google={script:{run:{withSuccessHandler:function(f){return run().withSuccessHandler(f);},withFailureHandler:function(f){return run().withFailureHandler(f);}},
        url:{getLocation:function(cb){cb({parameter:{p:${JSON.stringify(p)}}});}}}};
    })();`;
    let css = '.trocar{display:none!important}#btnBase{display:none!important}';
    if (!gestao()) css += '#btnCfg,#btnBase,#vCfg,#cfg{display:none!important}';
    const html = await texto('apps/ritmo.html');
    colocarIframe(montarDoc(html.replace('Publicado.</b> A planilha foi gravada no Drive — quem abrir o link já vê a base nova.', 'Publicado.</b> Todos os acessos já veem a base nova.'), prelude, css + await cssTema('ritmo')));
  } catch (e) { aviso('Não consegui abrir', esc(msgErro(e))); }
}

/* aparelhos por indicador: tira da base do Ritmo só os aparelhos, já com a loja certa (regras de loja) e com tipo de ativação */
function apIndDe(r) {
  if (!r || !r.recs || !r.aptipos || !r.aptipos.length) return { ok: false };
  const regras = (r.regrasLoja || []).map(x => ({ loja: x.loja, desde: x.desde || '0000-00-00', vends: (x.vendedores || []).map(v => String(v).toUpperCase()) }));
  const lojaDe = (vend, ds, loja) => { for (const g of regras) if (g.vends.indexOf(vend) >= 0 && ds >= g.desde) return g.loja; return loja; };
  const lojas = [], li = {}, rows = [];
  r.recs.forEach(x => {
    if (!(x[4] & 1)) return;   // x[8] = tipo de ativação (-1 = aparelho vendido sem tipo, ex.: Promoção Loja)
    const l = lojaDe(r.vendedores[x[2]], x[0], r.lojas[x[1]]);
    if (li[l] == null) { li[l] = lojas.length; lojas.push(l); }
    rows.push([x[0], li[l], x[8] == null ? -1 : x[8], x[5] || 0]);
  });
  return { ok: rows.length > 0, lim: r.limiteAparelho || 0, lojas, tipos: r.aptipos, rows };
}

async function abrirAparelhos() {
  carregando();
  try {
    const payload = await lerDataset('aparelhos');
    if (!payload || !payload.seed) {
      return aviso('Ainda sem dados', 'Nenhuma base de Aparelhos e Chip foi carregada. Vá em <b>Importar dados</b> para carregar.');
    }
    S.aparelhos = payload;
    try { S.modelos = await lerDataset('aparelhos-modelos'); } catch (e) { S.modelos = null; }
    let apInd = { ok: false };
    try { apInd = apIndDe(await lerDataset('ritmo')); } catch (e) { apInd = { ok: false }; }
    let rec = null;   // comissão e comissão res: só dono e admin (o dataset 'receita' nem é lido pelos outros perfis)
    if (gestao()) { try { const rr = await lerDataset('receita'); if (rr && rr.R && rr.R.length) rec = { M: rr.M, L: rr.L, T: rr.T, V: rr.V, R: rr.R.map(x => x.slice(0, 8)) }; } catch (e) { rec = null; } }
    const prelude = `window.__REC=${jsonSeguro(rec)}; window.__APIND=${jsonSeguro(apInd)}; window.__MOD=${jsonSeguro(S.modelos || null)}; window.__SEED=parent.__painel.aparelhosSeed(); window.__EXCL=parent.__painel.aparelhosExcl();
      window.claude={use:function(){return Promise.resolve({publish:function(doc){return parent.__painel.aparelhosSalvar(doc);}});}};`;
    let html = await texto('apps/aparelhos.html');
    html = html.replace('<script id="pagedata" type="application/json">{}</script>', '<script id="pagedata" type="application/json">' + jsonSeguro(payload.page || {}) + '</script>');
    colocarIframe(montarDoc(html, prelude, '#btnUp{display:none!important}' + await cssTema('aparelhos')));
  } catch (e) { aviso('Não consegui abrir', esc(msgErro(e))); }
}

async function abrirReceita() {
  carregando();
  try {
    if (!gestao()) return aviso('Sem acesso', 'A Visão de Receita é exclusiva do empresário.');
    const payload = await lerDataset('receita');
    const prelude = 'window.__RECEITA=' + jsonSeguro(payload && payload.R ? payload : {}) + ';';
    const html = await texto('apps/receita.html');
    colocarIframe(montarDoc(html, prelude, await cssTema('receita')));
  } catch (e) { aviso('Não consegui abrir', esc(msgErro(e))); }
}

async function abrirValidador() {
  carregando();
  try {
    if (!gestao()) return aviso('Sem acesso', 'O Validador de Comissão é exclusivo do dono e do empresário.');
    const html = await texto('apps/validador.html');
    colocarIframe(montarDoc(html, '', await cssTema('validador')));
  } catch (e) { aviso('Não consegui abrir', esc(msgErro(e))); }
}

async function abrirGerencial() {
  carregando();
  try {
    if (!gestao()) return aviso('Sem acesso', 'Os Indicadores Gerenciais são exclusivos do dono e do empresário.');
    let ritmo = null, rec = null, cfg = null;
    try { ritmo = await lerDataset('ritmo'); } catch (e) { ritmo = null; }
    try { rec = await lerDataset('receita'); } catch (e) { rec = null; }
    try { cfg = await lerDataset('ritmo-cfg'); } catch (e) { cfg = null; }
    let ext = null; try { ext = await lerDataset('extrato'); } catch (e) { ext = null; }
    const temV = !!(ritmo && ritmo.recs && ritmo.recs.length), temR = !!(rec && rec.R && rec.R.length), temE = !!(ext && ext.rows && ext.rows.length);
    if (!temV && !temR && !temE) return aviso('Ainda sem dados', 'Carregue a base do Ritmo Comercial (e, se quiser, a de Receita ou o extrato da Claro) em <b>Importar dados</b>.');
    if (temE) ext = Object.assign({}, ext, { lojas: window.ExtratoNucleo.rotuloLojas(S.lojas, ext.cods || []) });
    const prelude = 'window.__RITMO=' + jsonSeguro(temV ? ritmo : {}) + ';window.__CFG=' + jsonSeguro(cfg || {}) + ';window.__RECEITA=' + jsonSeguro(temR ? rec : {}) + ';window.__EXTRATO=' + jsonSeguro(temE ? ext : {}) + ';';
    colocarIframe(montarDoc(await texto('apps/gerencial.html'), prelude, ''));
  } catch (e) { aviso('Não consegui abrir', esc(msgErro(e))); }
}

async function abrirDre() {
  carregando();
  try {
    if (!gestao()) return aviso('Sem acesso', 'O DRE é exclusivo do dono e do empresário.');
    let dre = null, ritmo = null;
    try { dre = await lerDataset('dre'); } catch (e) { dre = null; }
    try { ritmo = await lerDataset('ritmo'); } catch (e) { ritmo = null; }
    let val = null; try { val = await lerDataset('dre-validador'); } catch (e) { val = null; }   // comissão validada e margem de rebate publicadas pelo Validador
    const prelude = 'window.__DREVAL=' + jsonSeguro(val || { meses: {} }) + ';window.__DRE=' + jsonSeguro(dre || {}) + ';window.__REGRAS=' + jsonSeguro((ritmo && ritmo.regrasLoja) || []) + ';';
    colocarIframe(montarDoc(await texto('apps/dre.html'), prelude, ''));
  } catch (e) { aviso('Não consegui abrir', esc(msgErro(e))); }
}

async function abrirClassif() {
  carregando();
  try {
    if (!gestao()) return aviso('Sem acesso', 'A Classificação é exclusiva do dono e do empresário.');
    const ritmo = await lerDataset('ritmo');
    if (!ritmo || !ritmo.recs || !ritmo.recs.length) return aviso('Ainda sem dados', 'Carregue a base do Ritmo Comercial em <b>Importar dados</b>: a classificação usa essa mesma base.');
    S.classif = (await lerDataset('classificacao')) || null;
    const ext = await lerDataset('extrato').catch(() => null);   // extrato de comissão (cubo): a Classificação só conta o que foi comissionado
    const prelude = 'window.__RITMO=' + jsonSeguro(ritmo) + ';window.__CLASSIF=' + jsonSeguro(S.classif) + ';window.__EXTRATO=' + jsonSeguro(ext && ext.rows ? { rows: ext.rows, meses: ext.meses } : null) + ';';
    colocarIframe(montarDoc(await texto('apps/classificacao.html'), prelude, ''));
  } catch (e) { aviso('Não consegui abrir', esc(msgErro(e))); }
}

async function abrirSimulador() {
  carregando();
  try {
    if (!gestao()) return aviso('Sem acesso', 'O Simulador de Comissão AA é exclusivo do dono e do empresário.');
    colocarIframe(montarDoc(await texto('apps/simulador.html'), '', ''));
  } catch (e) { aviso('Não consegui abrir', esc(msgErro(e))); }
}

async function abrirComissao() {
  carregando();
  try {
    const chave = gestao() ? 'comissao' : 'comissao:' + S.me.loja_id;
    const payload = await lerDataset(chave);
    if (!payload || !payload.data || !payload.data.M || !payload.data.M.length) {
      return aviso('Ainda sem dados', gestao()
        ? 'A base do Comissão e Meta ainda não foi carregada. Vá em <b>Importar dados</b> e envie o Excel do Controle Celular.'
        : 'A gestão ainda não publicou os dados da sua loja.');
    }
    S.comissao = payload;
    colocarIframe(montarDoc(await texto('apps/comissao.html'), '', await cssTema('comissao')));
  } catch (e) { aviso('Não consegui abrir', esc(msgErro(e))); }
}
function indiceLoja(D, l) {
  const alvo = new Set([l.nome].concat(l.apelidos || []).map(nomeBase));
  return D.L.findIndex(n => alvo.has(nomeBase(n)));
}
async function salvarComissao(data, cfg, cfgAt) {
  const linhas = [{ chave: 'comissao', loja_id: null, payload: { data, cfg, cfgAt } }];
  for (const l of S.lojas.filter(x => x.ativa)) {
    const li = indiceLoja(data, l); if (li < 0) continue;
    linhas.push({ chave: 'comissao:' + l.id, loja_id: l.id, payload: { data: ComissaoNucleo.subsetByLoja(data, li), cfg, cfgAt } });
  }
  await gravar(linhas);
  return linhas.length - 1;
}

/* Estornos publicados pelo Validador, juntos por mês: { 'AAAA-MM': [ {vend, loja, linhas} ] }. Opcional: se falhar, o app abre sem abatimento. */
async function lerEstornos(lojaId) {
  const est = {};
  try {
    const juntar = p => { for (const mk of Object.keys((p && p.meses) || {})) (est[mk] = est[mk] || []).push(...p.meses[mk]); };
    if (lojaId) juntar(await lerDataset('comissao-est:' + lojaId));
    else {
      const { data, error } = await sb.from('datasets').select('payload').eq('empresa_id', empId()).like('chave', 'comissao-est:%'); if (error) throw error;
      (data || []).forEach(r => juntar(r.payload));
    }
  } catch (e) { console.warn('estornos não carregados', e); }
  return est;
}

/* ====================== ponte com os apps ====================== */
window.__painel = {
  /* Validador: dados em chaves próprias 'validador-*', lidas só quando a aba abre; só gestão */
  /* detalhe das linhas do extrato Claro de um mês (só dono/admin) */
  extratoDet: async (mes) => { if (!gestao() || !/^\d{4}-\d{2}$/.test(mes)) throw new Error('Sem permissão.'); const d = await lerDataset('extrato-det:' + mes); return (d && d.linhas) || []; },
  validadorListar: async () => {
    if (!gestao()) throw new Error('Sem permissão.');
    const { data, error } = await sb.from('datasets').select('chave').eq('empresa_id', empId()).like('chave', 'validador-%');
    if (error) throw error;
    return (data || []).map(x => x.chave);
  },
  validadorLer: async (chave) => {
    if (!gestao() || !/^validador-(cfg|idx|(cc|ext|reb):\d{4}-\d{2})$/.test(chave)) throw new Error('Sem permissão.');
    return lerDataset(chave);
  },
  validadorSalvar: async (chave, payload) => {
    if (!gestao() || !/^validador-(cfg|idx|(cc|ext|reb):\d{4}-\d{2})$/.test(chave)) throw new Error('Sem permissão.');
    await gravar([{ chave, loja_id: null, payload }]);
    return true;
  },
  /* Estornos por vendedor (Validador -> Comissão e Meta). Chave 'comissao-est:<loja>' com loja_id: o gerente lê só a da própria loja.
     Formato: { meses: { 'AAAA-MM': [ { vend, loja, linhas:[{ntc,dv,tipo,plano,franq,com,mu,valor,motivo}] } ] } } */
  /* Validador -> DRE: comissão validada (paga pela Claro) e margem de rebate (margem + juros) por loja e competência.
     Dataset 'dre-validador' { meses: { 'AAAA-MM': { em, lojas: { '<nome da loja>': { com?, reb? } } } } }; publicar de novo substitui os campos enviados. */
  validadorPublicarDre: async (ym, itens) => {
    if (!gestao() || !/^\d{4}-\d{2}$/.test(ym)) throw new Error('Sem permissão.');
    const atual = (await lerDataset('dre-validador')) || { meses: {} };
    atual.meses = atual.meses || {};
    const mes = atual.meses[ym] || { lojas: {} };
    mes.em = new Date().toISOString().slice(0, 10);
    for (const it of itens || []) {
      if (!it.loja) continue;
      const o = Object.assign({}, mes.lojas[it.loja] || {});
      if (it.com != null) o.com = it.com;
      if (it.reb) o.reb = it.reb;
      mes.lojas[it.loja] = o;
    }
    atual.meses[ym] = mes;
    await gravar([{ chave: 'dre-validador', loja_id: null, payload: atual }]);
    return { lojas: Object.keys(mes.lojas).length };
  },
  validadorPublicarEstornos: async (mk, itens) => {
    if (!gestao() || !/^\d{4}-\d{2}$/.test(mk)) throw new Error('Sem permissão.');
    const porLoja = new Map(), semLoja = new Set();
    for (const it of itens || []) {
      const alvo = nomeBase(it.loja || '');
      const l = S.lojas.find(x => x.ativa && [x.nome].concat(x.apelidos || []).some(n => nomeBase(n) === alvo));
      if (!l) { semLoja.add(it.loja || '(sem loja)'); continue; }
      if (!porLoja.has(l.id)) porLoja.set(l.id, { l, lista: [] });
      porLoja.get(l.id).lista.push({ vend: it.vend, loja: l.nome, linhas: it.linhas });
    }
    const linhas = [];
    for (const [id, o] of porLoja) {
      const atual = (await lerDataset('comissao-est:' + id)) || { meses: {} };
      atual.meses = atual.meses || {}; atual.meses[mk] = o.lista;
      linhas.push({ chave: 'comissao-est:' + id, loja_id: id, payload: atual });
    }
    if (linhas.length) await gravar(linhas);
    return { lojas: linhas.length, semLoja: [...semLoja] };
  },
  lerBase: async () => S.ritmoTxt || '',
  salvarBase: async (txt) => { await salvarRitmo(JSON.parse(txt)); return true; },
  ritmoCfg: () => S.ritmoCfg || {},
  ritmoSalvarCfg: async (cfg) => {
    if (!gestao()) throw new Error('Só dono e administrador alteram metas e parâmetros.');
    await salvarCfgRitmo(cfg); S.ritmoCfg = cfg; return true;
  },
  comissaoInit: async () => {
    const p = S.comissao; if (!p) throw new Error('Sem dados do Comissão e Meta.');
    const vw = {};
    if (gestao()) {
      const { data: rs, error } = await sb.from('datasets').select('loja_id,payload').eq('empresa_id', empId()).like('chave', 'comissao-vw:%'); if (error) throw error;
      (rs || []).forEach(r => { const l = S.lojas.find(x => x.id === r.loja_id); if (!l) return; const li = indiceLoja(p.data, l); if (li >= 0 && r.payload && r.payload.vw) vw[p.data.L[li]] = r.payload.vw; });
      return { role: 'dono', data: p.data, cfg: p.cfg, cfgAt: p.cfgAt || 0, vw, est: await lerEstornos(null) };
    }
    const v = await lerDataset('comissao-vw:' + S.me.loja_id); if (v && v.vw) vw[p.data.L[0]] = v.vw;
    return { role: 'gerente', data: p.data, cfg: p.cfg, cfgAt: p.cfgAt || 0, vw, est: await lerEstornos(S.me.loja_id) };
  },
  comissaoSalvarVw: async (nome, json) => {
    let id = S.me.loja_id;
    if (gestao()) { const l = S.lojas.find(x => nomeBase(nome) === nomeBase(x.nome) || (x.apelidos || []).some(a => nomeBase(a) === nomeBase(nome))); if (!l) throw new Error('Loja não encontrada.'); id = l.id; }
    await gravar([{ chave: 'comissao-vw:' + id, loja_id: id, payload: { vw: JSON.parse(json) } }]);
    return true;
  },
  comissaoPublicarCfg: async (cfg) => {
    if (!gestao()) throw new Error('Só dono e administrador publicam.');
    const p = await lerDataset('comissao'); if (!p || !p.data) throw new Error('Não há base do Comissão carregada.');
    const at = Date.now(); await salvarComissao(p.data, cfg, at); S.comissao = Object.assign({}, p, { cfg, cfgAt: at }); return true;
  },
  aparelhosSeed: () => (S.aparelhos && S.aparelhos.seed) || { stores: [], vends: [], brands: [], rows: [] },
  aparelhosExcl: () => (S.aparelhos && S.aparelhos.excl) || [],
  aparelhosLojas: async () => { if (!S.aparelhos && gestao()) S.aparelhos = await lerDataset('aparelhos'); return ((S.aparelhos && S.aparelhos.seed && S.aparelhos.seed.stores) || []).slice(); },
  aparelhosMetas: async (mes, q, r) => {
    if (!gestao()) return false;
    if (!S.aparelhos) S.aparelhos = await lerDataset('aparelhos');
    if (!S.aparelhos) return false;
    const page = S.aparelhos.page || (S.aparelhos.page = { stamp: Date.now(), upd: {}, metas: {}, log: [] });
    page.metas = page.metas || {};
    const cur = page.metas[mes] = page.metas[mes] || { q: {}, r: {} };
    cur.q = Object.assign(cur.q || {}, q || {}); cur.r = Object.assign(cur.r || {}, r || {});
    Object.keys(cur.q).forEach(k => { if (!(cur.q[k] > 0)) delete cur.q[k]; }); Object.keys(cur.r).forEach(k => { if (!(cur.r[k] > 0)) delete cur.r[k]; });
    cur.atualizado = new Date().toISOString();
    await gravar([{ chave: 'aparelhos', loja_id: null, payload: { seed: S.aparelhos.seed, excl: S.aparelhos.excl || [], page } }]);
    return true;
  },
  xlsx: async () => { await carregarXLSX(); return true; },
  classifSalvar: async (txt) => {
    if (!gestao()) throw new Error('Sem permissão.');
    const d = JSON.parse(txt); if (!d || typeof d !== 'object') throw new Error('Configuração inválida.');
    await gravar([{ chave: 'classificacao', loja_id: null, payload: d }]); S.classif = d; return true;
  },
  receitaSalvar: async (txt) => {
    if (!gestao()) throw new Error('Sem permissão.');
    const d = JSON.parse(txt);
    if (!d || !d.R || !d.M) throw new Error('Base inválida.');
    await gravar([{ chave: 'receita', loja_id: null, payload: d }]);
    return true;
  },
  dreSalvar: async (txt) => {
    if (!gestao()) throw new Error('Sem permissão.');
    const d = JSON.parse(txt);
    if (!d || !Array.isArray(d.com)) throw new Error('Dados inválidos.');
    await gravar([{ chave: 'dre', loja_id: null, payload: d }]);
    return true;
  },
  aparelhosSalvar: async (doc) => {
    const m = /<script id="pagedata"[^>]*>([\s\S]*?)<\/script>/.exec(doc);
    if (!m) throw new Error('Não localizei os dados da página.');
    const page = JSON.parse(m[1].replace(/<\\\//g, '</'));
    await gravar([{ chave: 'aparelhos', loja_id: null, payload: { seed: S.aparelhos.seed, excl: S.aparelhos.excl || [], page } }]);
    S.aparelhos.page = page;
    return true;
  }
};

async function gravar(linhas) {
  const agora = new Date().toISOString();
  for (const l of linhas) {
    const { error } = await sb.from('datasets').upsert({ ...l, empresa_id: empId(), atualizado_em: agora, atualizado_por: S.me.id }, { onConflict: 'empresa_id,chave' });
    if (error) throw error;
  }
}

/* ====================== recorte do Ritmo por loja ====================== */
function fatiaRitmo(raw, apelidos) {
  const alvo = new Set(apelidos.map(norm));
  const L = raw.lojas || [], V = raw.vendedores || [];
  const regras = (raw.regrasLoja || []).map(r => ({ loja: r.loja, desde: r.desde || '0000-00-00', vends: (r.vendedores || []).map(v => String(v).toUpperCase()) }));
  const lojaDe = (vend, ds, loja) => { const v = String(vend).toUpperCase(); for (const r of regras) { if (r.vends.indexOf(v) >= 0 && ds >= r.desde) return r.loja; } return loja; };
  const mapL = new Map(), mapV = new Map(), lojasN = [], vendN = [], recs = [];
  for (const r of raw.recs || []) {
    if (!alvo.has(norm(lojaDe(V[r[2]], r[0], L[r[1]])))) continue;
    let li = mapL.get(r[1]); if (li === undefined) { li = lojasN.length; mapL.set(r[1], li); lojasN.push(L[r[1]]); }
    let vi = mapV.get(r[2]); if (vi === undefined) { vi = vendN.length; mapV.set(r[2], vi); vendN.push(V[r[2]]); }
    recs.push([r[0], li, vi, r[3], r[4], r[5], r[6], r[7]]);
  }
  const out = Object.assign({}, raw);
  out.lojas = lojasN; out.vendedores = vendN; out.recs = recs;
  out.volume = {}; Object.keys(raw.volume || {}).forEach(k => { if (alvo.has(norm(k.slice(11)))) out.volume[k] = raw.volume[k]; });
  out.hc = {}; Object.keys(raw.hc || {}).forEach(k => { if (alvo.has(norm(k))) out.hc[k] = raw.hc[k]; });
  const nomes = new Set(vendN.map(v => String(v).toUpperCase()));
  out.foraQuadro = (raw.foraQuadro || []).filter(v => nomes.has(String(v).toUpperCase()));
  out.regrasLoja = (raw.regrasLoja || []).filter(r => alvo.has(norm(r.loja)));
  out.metasIniciais = {}; Object.keys(raw.metasIniciais || {}).forEach(k => { if (alvo.has(norm(k.split('|')[1]))) out.metasIniciais[k] = raw.metasIniciais[k]; });
  out.hcIniciais = {}; Object.keys(raw.hcIniciais || {}).forEach(k => { if (alvo.has(norm(k))) out.hcIniciais[k] = raw.hcIniciais[k]; });
  return out;
}
async function salvarRitmo(raw) {
  const linhas = [{ chave: 'ritmo', loja_id: null, payload: raw }];
  for (const l of S.lojas.filter(x => x.ativa)) {
    linhas.push({ chave: 'ritmo:' + l.id, loja_id: l.id, payload: fatiaRitmo(raw, [l.nome].concat(l.apelidos || [])) });
  }
  await gravar(linhas);
  return linhas.length - 1;
}

async function salvarCfgRitmo(cfg) {
  const linhas = [{ chave: 'ritmo-cfg', loja_id: null, payload: cfg }];
  for (const l of S.lojas.filter(x => x.ativa)) {
    const alvo = new Set([l.nome].concat(l.apelidos || []).map(norm)), f = {};
    f.metas = {}; Object.keys(cfg.metas || {}).forEach(k => { if (alvo.has(norm(k.split('|')[1]))) f.metas[k] = cfg.metas[k]; });
    f.hc = {}; Object.keys(cfg.hc || {}).forEach(k => { if (alvo.has(norm(k))) f.hc[k] = cfg.hc[k]; });
    f.dias = cfg.dias || {};
    f.regras = Array.isArray(cfg.regras) ? cfg.regras.filter(r => alvo.has(norm(r.loja))) : null;
    linhas.push({ chave: 'ritmo-cfg:' + l.id, loja_id: l.id, payload: f });
  }
  await gravar(linhas);
}

/* ====================== entrada única: Excel do Controle Celular ====================== */
const LIM_APARELHO = 60;   // aparelho = Valor Venda acima de R$ 60; chip = de R$ 10 a R$ 60
function carregarXLSX() {
  return window.XLSX ? Promise.resolve() : new Promise((ok, no) => {
    const t = document.createElement('script'); t.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
    t.onload = ok; t.onerror = () => no(new Error('Não consegui carregar o leitor de Excel. Verifique a conexão e tente de novo.')); document.head.appendChild(t);
  });
}
const nomeBase = v => norm(String(v || '').replace(/\s*\(.*\)\s*/, ''));   // "IPIRA (9MVY)" -> "IPIRA"
function isoDe(v) {
  if (v instanceof Date) return v.getFullYear() + '-' + String(v.getMonth() + 1).padStart(2, '0') + '-' + String(v.getDate()).padStart(2, '0');
  if (typeof v === 'number') return new Date(Math.round((v - 25569) * 86400000)).toISOString().slice(0, 10);
  const t = String(v || '').trim(); let m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0');
  m = t.match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? m[0] : null;
}
function numBR(v) {
  if (typeof v === 'number') return v;
  const t = String(v || '').replace(/[R$\s]/g, ''); if (!t) return 0;
  return Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t) || 0;
}
const tcase = v => String(v).trim().split(/\s+/).map(w => ['de', 'da', 'do', 'dos', 'das', 'e'].includes(w.toLowerCase()) ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
function marcaDe(desc) { const t = norm(desc); for (const k of ['SAMSUNG', 'MOTOROLA', 'APPLE']) if (t.includes(k)) return k; return t.includes('IPHONE') ? 'APPLE' : 'DEMAIS'; }

/* lê o Excel uma única vez e devolve as linhas já limpas */
function lerLinhas(wb, raw) {
  const C = raw.colunas || {};
  const alvo = {}; ['data', 'atend', 'tipo', 'plano', 'valor', 'motivo', 'oper', 'vend', 'loja'].forEach(k => alvo[k] = norm(C[k] || k));
  alvo.desc = 'DESCRICAO DO PRODUTO';
  let best = null;
  wb.SheetNames.forEach(nm => {
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[nm], { header: 1, raw: true, blankrows: false });
    for (let i = 0; i < Math.min(8, rows.length); i++) {
      const hd = (rows[i] || []).map(norm), ix = {};
      Object.keys(alvo).forEach(k => { ix[k] = hd.indexOf(alvo[k]); });
      if (ix.data >= 0 && ix.vend >= 0 && ix.loja >= 0 && ix.tipo >= 0 && ix.valor >= 0) {
        const sc = Object.keys(ix).filter(k => ix[k] >= 0).length;
        if (!best || sc > best.sc) best = { sc, rows: rows.slice(i + 1), ix };
      }
    }
  });
  if (!best) throw new Error('Não encontrei as colunas da base (Data, Tipo de Ativação, Valor Venda, Vendedor, Loja (Venda)). Envie a planilha do Controle Celular no formato de sempre.');
  const g = (r, k) => best.ix[k] >= 0 ? r[best.ix[k]] : '';
  const out = [];
  best.rows.forEach(r => {
    if (!r || !r.length) return;
    const ds = isoDe(g(r, 'data')); if (!ds) return;
    const loja = String(g(r, 'loja') || '').trim(); if (!loja) return;
    out.push({
      ds, loja, vend: String(g(r, 'vend') || '').trim().toUpperCase(), tipo: String(g(r, 'tipo') || '').trim(),
      plano: String(g(r, 'plano') || '').trim(), motivo: String(g(r, 'motivo') || '').trim(), valor: numBR(g(r, 'valor')),
      oper: String(g(r, 'oper') || '').trim().toUpperCase(), atend: String(g(r, 'atend') || '').trim(), desc: String(g(r, 'desc') || '')
    });
  });
  if (!out.length) throw new Error('A planilha não trouxe nenhuma linha com data válida.');
  return out;
}

/* --- Ritmo Comercial: mesma regra do painel, com aparelho acima de R$ 60 --- */
function montarRitmo(linhas, raw, modo) {
  const L0 = raw.lojas || [], V0 = raw.vendedores || [];
  const porNome = new Map(L0.map(l => [nomeBase(l), l]));
  const canon = l => porNome.get(nomeBase(l)) || l;
  const regras = (raw.regrasLoja || []).map(r => ({ loja: r.loja, desde: r.desde || '0000-00-00', vends: (r.vendedores || []).map(v => String(v).toUpperCase()) }));
  const lojaDe = (vend, ds, loja) => { for (const r of regras) if (r.vends.indexOf(vend) >= 0 && ds >= r.desde) return r.loja; return loja; };
  const MK = raw.marcadores || {}, DP = raw.depara || {}, KPIS = raw.kpis, OPERS = raw.opers || ['TIM', 'VIVO', 'OUTROS'];
  const vol = {}, kpiAt = {};
  linhas.forEach(x => {
    x.loja = canon(x.loja);
    const k = x.ds + '|' + lojaDe(x.vend, x.ds, x.loja), b = vol[k] || (vol[k] = { at: new Set(), n: 0 });
    b.n++; if (x.atend) b.at.add(x.atend);
    const kp = DP[x.tipo]; if (kp && kp !== 'NAO CONSIDERAR' && x.atend) (kpiAt[x.atend] = kpiAt[x.atend] || new Set()).add(kp);
  });
  const volume = {}; Object.keys(vol).forEach(k => { volume[k] = [vol[k].at.size || vol[k].n, vol[k].n]; });
  const classeDe = at => { const t = kpiAt[at]; if (!t) return 2; if (t.has('CONTROLE')) return 0; if (t.has('POS')) return 1; return 2; };
  const oOK = o => OPERS.indexOf(o) >= 0 && o !== 'OUTROS' ? o : 'OUTROS';
  const novos = [];
  linhas.forEach(x => {
    const kp = DP[x.tipo], ki = (kp && kp !== 'NAO CONSIDERAR') ? KPIS.indexOf(kp) : -1;
    const ap = x.valor > LIM_APARELHO, seg = x.plano === MK.seg, port = x.plano === MK.port, troca = x.motivo === MK.troca;
    const dep = ki >= 0 && /dependente/i.test(x.tipo || ''), bm = norm(x.tipo) === 'ATIVACAO INTERNET';
    if (ki < 0 && !ap && !seg && !port && !troca && !bm) return;
    let op = -1, cl = -1; if (port) { op = OPERS.indexOf(oOK(x.oper)); cl = classeDe(x.atend); }
    novos.push({ ds: x.ds, loja: x.loja, vend: x.vend, ki, f: (ap ? 1 : 0) | (seg ? 2 : 0) | (port ? 4 : 0) | (troca ? 8 : 0) | (dep ? 16 : 0) | (bm ? 32 : 0), valor: ap ? Math.round(x.valor * 100) / 100 : 0, op, cl, ti: ap ? (x.tipo || '') : '' });
  });
  const ini = linhas.reduce((a, x) => x.ds < a ? x.ds : a, '9999-99-99'), fim = linhas.reduce((a, x) => x.ds > a ? x.ds : a, '0000-00-00');
  let objs = novos.slice(), vols = Object.assign({}, volume), trocados = 0;
  const antes = (raw.recs || []).length;
  if (modo !== 'tudo') {
    const antigos = (raw.recs || []).map(r => ({ ds: r[0], loja: L0[r[1]], vend: V0[r[2]], ki: r[3], f: r[4], valor: r[5] || 0, op: r[6], cl: r[7], ti: r[8] >= 0 ? ((raw.aptipos || [])[r[8]] || '') : '' }));
    const fora = antigos.filter(o => o.ds < ini || o.ds > fim);
    trocados = antigos.length - fora.length; objs = fora.concat(objs);
    vols = {}; Object.keys(raw.volume || {}).forEach(k => { const d = k.slice(0, 10); if (d < ini || d > fim) vols[k] = raw.volume[k]; });
    Object.keys(volume).forEach(k => vols[k] = volume[k]);
  }
  const lojas = [...new Set(objs.map(o => o.loja))].sort(), vends = [...new Set(objs.map(o => o.vend))].sort();
  const li = {}, vi = {}; lojas.forEach((l, i) => li[l] = i); vends.forEach((v, i) => vi[v] = i);
  objs.sort((a, b) => a.ds < b.ds ? -1 : a.ds > b.ds ? 1 : 0);
  // o tipo de ativação fica guardado só nos aparelhos (visão "Aparelhos por indicador"); a coluna 8 de cada registro aponta para esta lista
  const aptipos = [...new Set(objs.map(o => o.ti).filter(Boolean))].sort();
  const ti = {}; aptipos.forEach((t, i) => ti[t] = i);
  const novo = Object.assign({}, raw, { lojas, vendedores: vends, volume: vols, limiteAparelho: LIM_APARELHO, aptipos, recs: objs.map(o => [o.ds, li[o.loja], vi[o.vend], o.ki, o.f, o.valor, o.op, o.cl, o.ti ? ti[o.ti] : -1]) });
  return { raw: novo, antes, depois: novo.recs.length, trocados, consideradas: novos.length };
}

/* --- Aparelhos e Chip: aparelho acima de R$ 60, chip de R$ 10 a R$ 60, seguro fora --- */
function montarAparelhos(linhas, pay, modo, raw) {
  const seed = pay.seed, lojasSeed = (seed.stores || []).slice();
  const porNome = new Map(); S.lojas.filter(l => l.ativa).forEach(l => [l.nome].concat(l.apelidos || []).forEach(n => porNome.set(nomeBase(n), l.nome)));
  lojasSeed.forEach(l => { if (!porNome.has(nomeBase(l))) porNome.set(nomeBase(l), l); });
  const regras = ((raw && raw.regrasLoja) || []).map(r => ({ loja: r.loja, desde: r.desde || '0000-00-00', vends: (r.vendedores || []).map(v => String(v).toUpperCase()) }));
  const dias = new Map(), modDias = new Map(); let ap = 0, ch = 0, seg = 0, fora = 0, ign = 0;
  linhas.forEach(x => {
    let loja = null;
    for (const r of regras) if (r.vends.indexOf(x.vend) >= 0 && x.ds >= r.desde) { loja = porNome.get(nomeBase(r.loja)); break; }
    if (!loja) loja = porNome.get(nomeBase(x.loja));
    if (!loja) { fora++; return; }
    if (lojasSeed.indexOf(loja) < 0) lojasSeed.push(loja);
    if (norm(x.plano) === 'SEGURO PROTECAO MOVEL') { seg++; return; }
    const v = x.valor; let ty; if (v > LIM_APARELHO) ty = 0; else if (v >= 10) ty = 1; else { ign++; return; }
    ty ? ch++ : ap++;
    const k = Number(x.ds.replace(/-/g, '')), vend = x.vend ? tcase(x.vend) : 'Sem vendedor', br = ty ? '-' : marcaDe(x.desc);
    if (ty === 0 && window.ModeloUtil) {
      const mo = ModeloUtil.chaveModelo(x.desc);
      if (mo) { if (!modDias.has(k)) modDias.set(k, new Map()); const mm = modDias.get(k), k2 = loja + '|' + mo.k, o2 = mm.get(k2) || [loja, mo.k, mo.nome, mo.marca, 0, 0]; o2[4]++; o2[5] = Math.round((o2[5] + v) * 100) / 100; mm.set(k2, o2); }
    }
    if (!dias.has(k)) dias.set(k, new Map());
    const m = dias.get(k), kk = loja + '|' + vend + '|' + ty + '|' + br, o = m.get(kk) || [loja, vend, ty, br, 0, 0];
    o[4]++; o[5] = Math.round((o[5] + v) * 100) / 100; m.set(kk, o);
  });
  const ks = [...dias.keys()].sort((a, b) => a - b);
  const novo = JSON.parse(JSON.stringify(pay)); novo.page = novo.page || {}; novo.page.upd = novo.page.upd || {}; novo.seed.stores = lojasSeed;
  if (modo === 'tudo') {
    const vends = [], vIdx = new Map(), brands = ['SAMSUNG', 'MOTOROLA', 'APPLE', 'DEMAIS', '-'], rows = [];
    ks.forEach(k => dias.get(k).forEach(o => {
      let vi = vIdx.get(o[1]); if (vi === undefined) { vi = vends.length; vIdx.set(o[1], vi); vends.push(o[1]); }
      rows.push([k, lojasSeed.indexOf(o[0]), vi, o[2], brands.indexOf(o[3]), o[4], o[5]]);
    }));
    novo.seed = { stores: lojasSeed, vends, brands, rows }; novo.page.upd = {};
  } else {
    // o período do arquivo substitui tudo o que já havia nele: dias antigos dentro do intervalo que não vieram no arquivo também saem
    const k0 = ks[0], k1 = ks[ks.length - 1];
    novo.seed.rows = (novo.seed.rows || []).filter(r => r[0] < k0 || r[0] > k1);
    Object.keys(novo.page.upd).forEach(k => { if (+k >= k0 && +k <= k1) delete novo.page.upd[k]; });
    ks.forEach(k => { novo.page.upd[String(k)] = [...dias.get(k).values()]; });
  }
  novo.page.log = [{ em: new Date().toISOString(), arquivo: pay.__arquivo || 'Excel', de: ks[0], ate: ks[ks.length - 1], dias: ks.length, aparelhos: ap, chips: ch }].concat(novo.page.log || []).slice(0, 60);
  delete novo.__arquivo;
  return { pay: novo, ap, ch, seg, fora, ign, dias: ks.length, modDias };
}

/* --- Aparelhos por modelo: vendas (do Excel), estoque físico, Mapa de Ofertas e Tabela Nacional --- */
function montarModelos(antigo, modDias, modo) {
  const novo = antigo ? JSON.parse(JSON.stringify(antigo)) : {};
  const ks = [...modDias.keys()].sort((a, b) => a - b); if (!ks.length) return novo;
  const lojasV = novo.lojas || [], modsV = novo.mods || [];
  let linhas = (novo.vendas || []).map(r => [r[0], lojasV[r[1]], modsV[r[2]] && modsV[r[2]].k, modsV[r[2]] && modsV[r[2]].nome, modsV[r[2]] && modsV[r[2]].marca, r[3], r[4]]).filter(r => r[1] && r[2]);
  if (modo === 'tudo') linhas = []; else { const k0 = ks[0], k1 = ks[ks.length - 1]; linhas = linhas.filter(r => r[0] < k0 || r[0] > k1); }
  ks.forEach(k => modDias.get(k).forEach(o => linhas.push([k, o[0], o[1], o[2], o[3], o[4], o[5]])));
  const lojas = [], mods = [], li = new Map(), mi = new Map(), vendas = [];
  linhas.sort((a, b) => a[0] - b[0]).forEach(r => {
    let l = li.get(r[1]); if (l === undefined) { l = lojas.length; li.set(r[1], l); lojas.push(r[1]); }
    let m = mi.get(r[2]); if (m === undefined) { m = mods.length; mi.set(r[2], m); mods.push({ k: r[2], nome: r[3], marca: r[4] }); }
    vendas.push([r[0], l, m, r[5], r[6]]);
  });
  novo.lojas = lojas; novo.mods = mods; novo.vendas = vendas; novo.vendasEm = new Date().toISOString();
  return novo;
}
function mapaLojasModelo() {
  const porNome = new Map(); S.lojas.filter(l => l.ativa).forEach(l => [l.nome].concat(l.apelidos || []).forEach(n => porNome.set(nomeBase(n), l.nome)));
  return { mapa: porNome, lojas: [...new Set(porNome.values())] };
}
async function gravarModelos(fn) {
  const atual = (await lerDataset('aparelhos-modelos')) || {};
  const novo = fn(atual); await gravar([{ chave: 'aparelhos-modelos', loja_id: null, payload: novo }]); S.modelos = novo; return novo;
}
const hojeISO = () => new Date().toISOString().slice(0, 10);
async function lerPlanilha(file, opts) {
  await carregarXLSX(); return XLSX.read(new Uint8Array(await file.arrayBuffer()), Object.assign({ type: 'array', cellDates: true }, opts || {}));
}
async function enviarEstoque(file) {
  const m = $('#esMsg'); m.className = 'msg'; m.textContent = 'Lendo o estoque…';
  try {
    const wb = await lerPlanilha(file), linhas = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: null });
    const { mapa, lojas } = mapaLojasModelo(), r = ModeloUtil.lerEstoque(linhas, mapa, lojas);
    if (!r.total) throw new Error('Não encontrei aparelhos no arquivo (colunas esperadas: Descrição, Estoque, Local).');
    await gravarModelos(a => Object.assign(a, { estoque: { em: hojeISO(), arquivo: file.name, itens: r.itens } }));
    const sl = Object.keys(r.semLoja);
    m.className = 'msg ok';
    m.textContent = `Estoque carregado: ${r.total} aparelhos em ${new Set(r.itens.map(i => i.k)).size} modelos${r.defeito ? ` (${r.defeito} com defeito ficaram de fora)` : ''}.` + (sl.length ? ` Locais que não bateram com nenhuma loja cadastrada (entraram como local separado): ${sl.join(', ')} — se forem uma loja sua, inclua o nome como apelido no cadastro da loja e envie o estoque de novo.` : '');
  } catch (err) { m.className = 'msg'; m.textContent = 'Não deu certo: ' + msgErro(err); }
}
async function enviarMapa(file) {
  const m = $('#mpMsg'); m.className = 'msg'; m.textContent = 'Lendo o arquivo de ofertas…';
  try {
    const wb = await lerPlanilha(file), nomes = wb.SheetNames.map(n => ModeloUtil.norm(n));
    const ehResumo = nomes.includes('RESUMO TABELA SINGLE') || nomes.includes('RESUMO TABELA COMBO');
    let r, fonte, ini = null, fim = null;
    if (ehResumo) {
      ini = ($('#mpIni') && $('#mpIni').value) || null; fim = ($('#mpFim') && $('#mpFim').value) || null;
      if (!ini || !fim) throw new Error('Informe a vigência do Resumo Executivo (de / até) antes de enviar o arquivo.');
      r = ModeloUtil.lerResumo(XLSX, wb, { ini, fim }); fonte = 'Resumo Executivo';
    } else {
      r = ModeloUtil.lerMapa(XLSX, wb); fonte = 'Mapa de Ofertas';
      if (!r.itens.length) {
        const soAcess = wb.SheetNames.some(n => /ACS|ACESS|DEZEMBRO|NATAL|BUNDLE/i.test(n));
        throw new Error('Não achei ofertas de aparelho neste arquivo.' + (soAcess ? ' Ele parece ter só acessórios: para aparelho, envie o Resumo Executivo (abas "Resumo Tabela" e "Resumo Boost").' : ' ' + r.avisos.join(' ')));
      }
    }
    if (!r.itens.length) throw new Error('Não achei ofertas. ' + r.avisos.join(' '));
    const fims = r.itens.flatMap(o => o.ofertas.map(x => x.fim).concat(o.boost ? [o.boost.fim] : [])).filter(Boolean).sort();
    let somou = 0, arqs = file.name;
    await gravarModelos(a => {
      let itens = r.itens;
      const ant = a.mapa;
      if (ehResumo && ant && ant.fonte === fonte && Array.isArray(ant.itens) && ant.itens.length) {
        const fimAnt = ant.itens.flatMap(o => o.ofertas.map(x => x.fim)).filter(Boolean).sort().pop();
        if (!fimAnt || fimAnt >= ini) {                       // Resumo ainda vigente: o novo complementa/atualiza (mesmo modelo = vale o mais novo)
          const mp = new Map(ant.itens.map(o => [o.k, o]));
          r.itens.forEach(o => mp.set(o.k, o));
          itens = [...mp.values()]; somou = ant.itens.length;
          arqs = (ant.arquivo && !String(ant.arquivo).includes(file.name) ? ant.arquivo + ' + ' : '') + file.name;
        }
      }
      r.itens = itens;
      return Object.assign(a, { mapa: { em: hojeISO(), arquivo: arqs, fonte, itens } });
    });
    m.className = 'msg ok'; m.textContent = `${fonte} carregado: ${r.itens.length} modelos${somou ? ' (somado ao Resumo que já estava carregado; modelo repetido vale o do arquivo mais novo)' : ''}, ${r.itens.filter(o => o.boost).length} com Boost${fims.length ? ', vigência até ' + brData(fims[fims.length - 1]) : ''}.` + (r.semBoost && r.semBoost.length ? ` Sem linha de Boost no arquivo (ficam como "Boost a confirmar"): ${r.semBoost.join(', ')}.` : '') + (r.avisos.length ? ' Avisos: ' + r.avisos.join(' ') : '');
  } catch (err) { m.className = 'msg'; m.textContent = 'Não deu certo: ' + msgErro(err); }
}
async function enviarTabela(file) {
  const m = $('#tbMsg'); m.className = 'msg'; m.textContent = 'Lendo a Tabela Nacional…';
  try {
    const wb = await lerPlanilha(file), preco = ModeloUtil.lerTabela(XLSX, wb), n = Object.keys(preco).length;
    if (!n) throw new Error('Não achei a aba "Aparelhos Consumo" com preços.');
    await gravarModelos(a => Object.assign(a, { tabela: { em: hojeISO(), arquivo: file.name, preco } }));
    m.className = 'msg ok'; m.textContent = `Tabela Nacional carregada: ${n} modelos com preço de tabela.`;
  } catch (err) { m.className = 'msg'; m.textContent = 'Não deu certo: ' + msgErro(err); }
}

function montarComissao(wb, antigo, modo) {
  const json = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: null });
  const nw = ComissaoNucleo.aggregateRows(json);
  if (!nw.M.length) return { erro: 'Não achei vendas com data válida para a comissão.' };
  const velho = antigo && antigo.data;
  if (modo === 'tudo' || !velho) return { data: nw, nw, linhas: json.length };
  // mês só é substituído se o arquivo cobre desde o primeiro dia de venda já carregado (o dia 1 pode ser feriado ou domingo)
  const mnVelho = velho.MN || {};
  const ruim = nw.M.filter(m => velho.M.includes(m) && (nw.MN[m] || 1) > (mnVelho[m] != null ? mnVelho[m] : 3));
  if (ruim.length) return { pulou: ruim, nw, linhas: json.length };
  return { data: ComissaoNucleo.mergeData(velho, nw), nw, linhas: json.length };
}
const mesRot = mk => { const [y, m] = mk.split('-'); return ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][+m - 1] + '/' + y; };
let PREVIA = null;
const brData = iso => iso.split('-').reverse().join('/');
async function lerExcelUnico(file) {
  const m = $('#xlMsg'), pv = $('#xlPrev');
  m.className = 'msg'; m.textContent = 'Lendo ' + file.name + '…'; pv.innerHTML = ''; PREVIA = null;
  try {
    await carregarXLSX();
    const raw = await lerDataset('ritmo');
    if (!raw || !raw.recs) throw new Error('Antes da primeira entrada pelo Excel, carregue o ritmo.json (cartão abaixo): ele traz as regras de leitura do Ritmo.');
    const apar = await lerDataset('aparelhos');
    const wb = XLSX.read(new Uint8Array(await file.arrayBuffer()), { type: 'array', cellDates: true });
    const linhas = lerLinhas(wb, raw);
    const comis = await lerDataset('comissao');
    const ini = linhas.reduce((a, x) => x.ds < a ? x.ds : a, '9999'), fim = linhas.reduce((a, x) => x.ds > a ? x.ds : a, '0000');
    PREVIA = { file: file.name, linhas, raw, apar, comis, wb, ini, fim };
    const modo = ($('input[name="xlModo"]:checked') || {}).value || 'periodo';
    const r = montarRitmo(linhas.map(x => ({ ...x })), raw, modo);
    let ha = '';
    if (apar && apar.seed) { const a = montarAparelhos(linhas, Object.assign({ __arquivo: file.name }, apar), modo, raw); ha = `<li><b>Aparelhos e Chip:</b> ${a.ap} aparelhos e ${a.ch} chips em ${a.dias} dia(s)${a.seg ? ` · ${a.seg} seguro(s) fora da conta` : ''}${a.fora ? ` · ${a.fora} linha(s) de loja não cadastrada` : ''}</li>`; }
    else ha = '<li>Aparelhos e Chip ainda não tem base carregada: só o Ritmo será atualizado.</li>';
    const c = montarComissao(wb, comis, modo);
    const hc = c.erro ? `<li><b>Comissão e Meta:</b> ${c.erro}</li>` : c.pulou
      ? `<li><b>Comissão e Meta não será atualizado:</b> o arquivo começa depois do primeiro dia já carregado em ${c.pulou.map(mesRot).join(", ")}. Para a comissão, envie o acumulado do mês (dia 1 até hoje), ou o ano inteiro.</li>`
      : `<li><b>Comissão e Meta:</b> ${c.nw.M.map(k => mesRot(k) + ' até o dia ' + c.nw.D[k]).join(' · ')}${modo === 'tudo' ? ' (substituição total)' : ''}${Object.keys(c.nw.unmapped || {}).length ? ' · tipos sem regra: ' + Object.keys(c.nw.unmapped).join(', ') : ''}</li>`;
    ha += hc;
    m.className = 'msg ok'; m.textContent = 'Arquivo lido. Confira e confirme abaixo.';
    pv.innerHTML = `<div class="destaque"><ul>
      <li><b>${linhas.length}</b> linhas lidas · período <b>${brData(ini)} a ${brData(fim)}</b></li>
      <li><b>Ritmo Comercial:</b> ${r.consideradas} registros considerados · a base passa de ${r.antes} para <b>${r.depois}</b>${modo === 'tudo' ? ' (substituição total)' : ` (${r.trocados} registros desse período foram trocados)`}</li>${ha}
      <li>Regra de aparelho: Valor Venda acima de <b>R$ ${LIM_APARELHO}</b> nos dois painéis.</li></ul>
      <button class="btn pri" id="xlOk">Incluir nos painéis</button> <button class="btn" id="xlCancel">Cancelar</button></div>`;
    $('#xlOk').addEventListener('click', confirmarExcel); $('#xlCancel').addEventListener('click', () => { PREVIA = null; pv.innerHTML = ''; m.textContent = ''; $('#arqXl').value = ''; });
  } catch (err) { m.className = 'msg'; m.textContent = 'Não deu certo: ' + msgErro(err); }
}
async function confirmarExcel() {
  const P = PREVIA; if (!P) return; const m = $('#xlMsg'); $('#xlOk').disabled = true; m.className = 'msg'; m.textContent = 'Gravando nos dois painéis e refazendo os recortes por loja…';
  try {
    const modo = ($('input[name="xlModo"]:checked') || {}).value || 'periodo';
    const r = montarRitmo(P.linhas.map(x => ({ ...x })), P.raw, modo);
    const n = await salvarRitmo(r.raw);
    if (P.apar && P.apar.seed) { const a = montarAparelhos(P.linhas, Object.assign({ __arquivo: P.file }, P.apar), modo, P.raw); await gravar([{ chave: 'aparelhos', loja_id: null, payload: a.pay }]); await gravarModelos(ant => montarModelos(ant, a.modDias, modo)); }
    const c = montarComissao(P.wb, P.comis, modo); let txtC = '';
    if (c.data) { await salvarComissao(c.data, (P.comis && P.comis.cfg) || ComissaoNucleo.defaultCfg(), (P.comis && P.comis.cfgAt) || 0); txtC = ' e Comissão e Meta'; }
    m.className = 'msg ok'; m.textContent = `Pronto. Ritmo (${r.depois} registros, ${n} recortes de loja)${P.apar && P.apar.seed ? ', Aparelhos e Chip' : ''}${txtC} atualizados. Base agora até ${brData(P.fim)}.${c.pulou ? ' A comissão ficou como estava (arquivo não começa no dia 1).' : ''}`;
    $('#xlPrev').innerHTML = ''; PREVIA = null; $('#arqXl').value = '';
  } catch (err) { m.className = 'msg'; m.textContent = 'Não deu certo: ' + msgErro(err); $('#xlOk') && ($('#xlOk').disabled = false); }
}

/* ====================== importar dados ====================== */
function abrirDados() {
  $('#palco').innerHTML = `<div class="pagina">
    <div class="cartao"><header><h2>Atualizar pelo Excel do Controle Celular</h2><span>Uma entrada só alimenta Ritmo Comercial, Aparelhos e Chip e Comissão e Meta</span></header>
    <div class="corpo">
      <div class="solta"><b>Escolha a planilha (.xlsx)</b><br><span class="nota">Ideal: o acumulado do ano (ou do mês, do dia 1 até hoje). Alimenta Ritmo, Aparelhos e Chip e Comissão e Meta. Aparelho = Valor Venda acima de R$ 60.</span><br>
      <input type="file" id="arqXl" accept=".xlsx,.xlsm,.xls"></div>
      <div class="nota" style="margin:8px 0"><label><input type="radio" name="xlModo" value="periodo" checked> Atualizar só os dias do arquivo (o resto do ano fica como está)</label><br>
      <label><input type="radio" name="xlModo" value="tudo"> Substituir tudo (use só com a base do ano inteiro: apaga o que não estiver no arquivo)</label></div>
      <p class="msg" id="xlMsg" role="status"></p><div id="xlPrev"></div>
    </div></div>
    <div class="cartao"><header><h2>Importar dados</h2><span>Carrega os arquivos de dados no servidor (somente dono e administrador)</span></header>
    <div class="corpo">
      <div class="solta"><b>Escolha o arquivo de dados</b><br><span class="nota">Aceita o arquivo do Ritmo Comercial (<code>ritmo.json</code>), de Aparelhos e Chip (<code>aparelhos.json</code>) ou os destaques de campanha (<code>campanha-aparelhos.json</code>).</span><br>
      <input type="file" id="arqDados" accept=".json,application/json"></div>
      <p class="msg" id="dadosMsg" role="status"></p>
      <p class="nota">Este cartão serve só para a primeira carga. As atualizações do dia a dia entram pelo Excel, no cartão acima.</p>
    </div></div>
    <div class="cartao"><header><h2>Estoque e ofertas de aparelho</h2><span>Alimenta a visão "Aparelhos por modelo" em Aparelhos e Chip</span></header>
    <div class="corpo">
      <div class="solta"><b>1. Estoque físico (.xlsx)</b><br><span class="nota">Relatório "Produtos - Estoque Físico" (colunas Descrição, Estoque, Local, Dias). Substitui o estoque anterior — envie a posição mais recente.</span><br>
      <input type="file" id="arqEstoque" accept=".xlsx,.xlsm,.xls"></div><p class="msg" id="esMsg" role="status"></p>
      <div class="solta"><b>2. Ofertas de aparelho (.xlsx)</b><br><span class="nota">Aceita o <b>Resumo Executivo</b> (abas "Resumo Tabela Single/Combo" e "Resumo Boost Single/Combo": Multi usa as abas Combo, Controle usa as Single) ou o Mapa de Ofertas com as abas "Ofertas Regulares" e "Boost Claro Troca". Substitui as ofertas anteriores. Acessórios são ignorados.</span><br>
      <span class="nota">Vigência do Resumo (ele não traz datas): de <input type="date" id="mpIni" value="2026-12-01"> até <input type="date" id="mpFim" value="2027-01-06"></span><br>
      <input type="file" id="arqMapa" accept=".xlsx,.xlsm,.xls"></div><p class="msg" id="mpMsg" role="status"></p>
      <div class="solta"><b>3. Tabela Nacional de preços (.xlsx) — opcional</b><br><span class="nota">Serve de preço de tabela quando o modelo não tem oferta. Se oferta e tabela divergirem, vale a oferta.</span><br>
      <input type="file" id="arqTabela" accept=".xlsx,.xlsm,.xls"></div><p class="msg" id="tbMsg" role="status"></p>
    </div></div>
    <div class="cartao"><header><h2>Extrato de comissão da Claro (.csv)</h2><span>Alimenta "Extrato Claro" em Indicadores Gerenciais (leitura direta, sem o Validador)</span></header>
    <div class="corpo">
      <div class="solta"><b>Escolha os arquivos do extrato (pode marcar vários de uma vez)</b><br><span class="nota">Entram só as linhas com VALIDO_COMISSAO = t, ou seja, o que a Claro aplicou: vendas pagas, serviços, estornos debitados e devoluções de estorno. Linhas a debitar no futuro ficam de fora. Reenviar o mesmo arquivo não duplica nada. O extrato de rebate não é lido aqui.</span><br>
      <input type="file" id="arqExtrato" accept=".csv,text/csv,.xlsx,.xls,.xlsm" multiple></div>
      <p class="msg" id="exMsg" role="status"></p>
    </div></div>
    <div class="cartao"><header><h2>Refazer os recortes por loja</h2><span>Use depois de cadastrar uma loja nova ou mudar os nomes (apelidos) de uma loja</span></header>
    <div class="corpo"><button class="btn" id="btnRefazer">Refazer recortes do Ritmo Comercial</button><p class="msg" id="refMsg" role="status"></p></div></div>
  </div>`;
  $('#arqXl').addEventListener('change', e => { const f = e.target.files[0]; if (f) lerExcelUnico(f); });
  document.querySelectorAll('input[name="xlModo"]').forEach(r => r.addEventListener('change', () => { const f = $('#arqXl').files[0]; if (f) lerExcelUnico(f); }));
  $('#arqExtrato').addEventListener('change', async e => { const fs = [...e.target.files]; if (fs.length) await enviarExtrato(fs); e.target.value = ''; });
  $('#arqEstoque').addEventListener('change', async e => { const f = e.target.files[0]; if (f) await enviarEstoque(f); e.target.value = ''; });
  $('#arqMapa').addEventListener('change', async e => { const f = e.target.files[0]; if (f) await enviarMapa(f); e.target.value = ''; });
  $('#arqTabela').addEventListener('change', async e => { const f = e.target.files[0]; if (f) await enviarTabela(f); e.target.value = ''; });
  $('#arqDados').addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return; const m = $('#dadosMsg'); m.className = 'msg'; m.textContent = 'Lendo o arquivo…';
    try {
      const d = JSON.parse(await f.text());
      if (d && d.recs && d.lojas && d.vendedores) {
        m.textContent = 'Enviando o Ritmo Comercial e gerando os recortes por loja…';
        const n = await salvarRitmo(d);
        m.className = 'msg ok'; m.textContent = `Ritmo Comercial carregado (${d.recs.length} registros) e ${n} recortes de loja gerados.`;
      } else if (d && d.seed && d.page) {
        m.textContent = 'Enviando Aparelhos e Chip…';
        await gravar([{ chave: 'aparelhos', loja_id: null, payload: d }]);
        m.className = 'msg ok'; m.textContent = `Aparelhos e Chip carregado (${d.seed.rows.length} linhas da base).`;
      } else if (d && d.campanha && Array.isArray(d.campanha.itens)) {
        await gravarModelos(a => Object.assign(a, { campanha: d.campanha }));
        m.className = 'msg ok'; m.textContent = `Destaques da campanha carregados (${d.campanha.itens.length} modelos, ${d.campanha.nome || 'campanha'}).`;
      } else throw new Error('Arquivo não reconhecido.');
    } catch (err) { m.className = 'msg'; m.textContent = 'Não deu certo: ' + msgErro(err); }
    e.target.value = '';
  });
  $('#btnRefazer').addEventListener('click', async () => {
    const m = $('#refMsg'); m.className = 'msg'; m.textContent = 'Refazendo…';
    try {
      const raw = await lerDataset('ritmo'); if (!raw) throw new Error('Não há base do Ritmo carregada.');
      const n = await salvarRitmo(raw); m.className = 'msg ok'; m.textContent = `${n} recortes de loja refeitos.`;
    } catch (err) { m.textContent = msgErro(err); }
  });
}

/* ====================== extrato de comissão da Claro (leitura direta) ======================
   Linhas válidas (t) ficam em 'extrato-det:AAAA-MM' (detalhe, lido só quando se abre a aba Detalhe) e o cubo agregado em 'extrato'
   (o que o Indicadores Gerenciais lê). Reimportar é seguro: linha idêntica não entra duas vezes. Detalhes em assets/extrato-nucleo.js. */
async function enviarExtrato(files) {
  const m = $('#exMsg'); m.className = 'msg'; const EN = window.ExtratoNucleo;
  try {
    const porMes = {}; const falhas = []; let lidas = 0, ign = 0;
    for (const f of files) {
      m.textContent = 'Lendo ' + f.name + '…';
      let txt;
      if (/\.(xlsx|xlsm|xls)$/i.test(f.name)) {   // extrato em Excel: acha a aba com VALIDO_COMISSAO e converte para o texto do CSV da Claro
        await carregarXLSX(); const wb = XLSX.read(new Uint8Array(await f.arrayBuffer()), { type: 'array' }); txt = null;
        for (const sn of wb.SheetNames) { const mt = XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, raw: true, defval: null, blankrows: false }); txt = EN.extratoXlsxParaCsv(mt, XLSX.SSF); if (txt) break; }
        if (!txt) { falhas.push(f.name); continue; }
      } else txt = await f.text();
      const r = EN.lerExtrato(txt);
      if (!r) { falhas.push(f.name); continue; }
      lidas += r.linhas.length; ign += r.ignoradas;
      for (const l of r.linhas) (porMes[l[5]] = porMes[l[5]] || []).push(l);
    }
    const meses = Object.keys(porMes).sort();
    if (!meses.length) throw new Error(falhas.length ? 'Nenhum arquivo é extrato de comissão (' + falhas.join(', ') + ').' : 'Não encontrei linhas válidas (VALIDO_COMISSAO = t).');
    const atual = (await lerDataset('extrato')) || { rows: [], meses: [] };
    let rows = (atual.rows || []).filter(r => !meses.includes(r[0])), repetidas = 0, novas = 0;
    for (const mes of meses) {
      m.textContent = 'Gravando ' + mes + '…';
      const velho = (await lerDataset('extrato-det:' + mes)) || { linhas: [] };
      const u = EN.unir(velho.linhas || [], porMes[mes]); repetidas += u.repetidas; novas += u.linhas.length - (velho.linhas || []).length;
      await gravar([{ chave: 'extrato-det:' + mes, loja_id: null, payload: { linhas: u.linhas } }]);
      rows = rows.concat(EN.agregar(u.linhas));
    }
    const cods = [...new Set(rows.map(r => r[1]))].sort();
    await gravar([{ chave: 'extrato', loja_id: null, payload: { rows, meses: [...new Set(rows.map(r => r[0]))].sort(), cods, atualizado: new Date().toISOString() } }]);
    m.className = 'msg ok';
    m.textContent = `Extrato carregado: ${novas} linha(s) nova(s) em ${meses.length} mês(es) (${meses.join(', ')}); ${repetidas} já existiam; ${ign} linha(s) não aplicadas (VALIDO = f) ficaram de fora.` + (falhas.length ? ' Ignorados (não são extrato de comissão): ' + falhas.join(', ') + '.' : '');
  } catch (e) { m.className = 'msg'; m.textContent = 'Não deu certo: ' + msgErro(e); }
}

/* ====================== empresas (só o dono) ====================== */
async function abrirEmpresas() {
  carregando();
  try {
    if (S.me.papel !== 'dono') return aviso('Sem acesso', 'Somente o dono gerencia empresas.');
    const { data: emps } = await sb.from('empresas').select('*').order('nome'); S.empresas = emps || [];
    const { data: us, error } = await sb.from('profiles').select('*').eq('papel', 'admin').order('nome'); if (error) throw error;
    const linhas = S.empresas.map(x => {
      const dono = us.filter(u => u.empresa_id === x.id);
      return `<tr data-emp="${x.id}"><td><b>${esc(x.nome)}</b>${S.empresa && S.empresa.id === x.id ? ' <span class="pilula ok">aberta agora</span>' : ''}</td>
        <td>${dono.length ? dono.map(u => `<div>${esc(u.nome || u.email)}<br><small style="color:var(--muted)">${esc(u.email || '')}</small></div>`).join('') : '—'}</td>
        <td><div class="acoes"><button class="btn mini principal" data-e="abrir">Abrir esta empresa</button>${dono.map(u => `<button class="btn mini" data-e="link" data-id="${u.id}">Link de acesso${dono.length > 1 ? ' · ' + esc((u.nome || '').split(' ')[0]) : ''}</button>`).join('')}</div></td></tr>`;
    }).join('');
    $('#palco').innerHTML = `<div class="pagina">
      <div class="cartao"><header><h2>Nova empresa</h2><span>Você convida o empresário. Ele cria a própria senha pelo link e depois cadastra gerentes e vendedores.</span></header>
      <div class="corpo"><form id="formEmp" class="grade">
        <div><label for="emNome">Nome da empresa</label><input id="emNome" required maxlength="60"></div>
        <div><label for="emResp">Nome do empresário</label><input id="emResp" required maxlength="80"></div>
        <div><label for="emMail">E-mail do empresário</label><input id="emMail" type="email" required></div>
        <div><button class="btn principal" type="submit">Criar empresa e gerar convite</button></div></form>
        <p class="msg" id="emMsg" role="status"></p><div id="emOk"></div></div></div>
      <div class="cartao"><header><h2>Empresas</h2><span>Cada empresa tem dados totalmente separados.</span></header>
      <div class="tabela-w"><table class="t"><thead><tr><th>Empresa</th><th>Empresário</th><th></th></tr></thead><tbody>${linhas || '<tr><td colspan="3">Nenhuma empresa ainda.</td></tr>'}</tbody></table></div></div></div>`;
    $('#formEmp').addEventListener('submit', async (e) => {
      e.preventDefault(); const m = $('#emMsg'); m.className = 'msg'; m.textContent = 'Criando…'; $('#emOk').innerHTML = '';
      try {
        const nome = $('#emResp').value.trim();
        const r = await chamarUsuarios({ acao: 'nova_empresa', empresa_nome: $('#emNome').value.trim(), nome, email: $('#emMail').value.trim() });
        const { data: e2 } = await sb.from('empresas').select('*').order('nome'); S.empresas = e2 || []; pintarTopo();
        const html = caixaLink(r.link, nome); await abrirEmpresas(); $('#emOk').innerHTML = html; ligarCopiar();
      } catch (err) { m.textContent = msgErro(err); }
    });
    S._empH = async (e) => {
      const b = e.target.closest('button[data-e]'); if (!b) return; const tr = b.closest('tr');
      try {
        if (b.dataset.e === 'abrir') { await trocarEmpresa(tr.dataset.emp); const ab = abasVisiveis().find(a => a.id === 'ritmo'); if (ab) irPara('ritmo'); }
        else if (b.dataset.e === 'link') {
          const r = await chamarUsuarios({ acao: 'gerar_link', id: b.dataset.id });
          let box = tr.querySelector('.linkcell'); if (!box) { box = document.createElement('div'); box.className = 'linkcell'; tr.querySelector('.acoes').after(box); }
          box.innerHTML = caixaLink(r.link, ''); ligarCopiar();
        }
      } catch (err) { alert(msgErro(err)); }
    };
    $('#palco').addEventListener('click', S._empH);
  } catch (e) { aviso('Não consegui abrir as empresas', esc(msgErro(e))); }
}

/* ====================== cadastros ====================== */
async function chamarUsuarios(corpo) {
  const { data, error } = await sb.functions.invoke('usuarios', { body: Object.assign({ empresa_id: empId(), site: location.origin + location.pathname }, corpo) });
  if (error) {
    let msg = error.message;
    try { const j = await error.context.json(); if (j && j.erro) msg = j.erro; } catch (e) { /* mantém */ }
    throw new Error(msg);
  }
  if (data && data.erro) throw new Error(data.erro);
  return data;
}
const senhaAleatoria = () => { const a = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'; const u = crypto.getRandomValues(new Uint32Array(10)); return Array.from(u, x => a[x % a.length]).join(''); };

async function abrirCadastros() {
  carregando();
  try {
    const { data: lj } = await sb.from('lojas').select('*').eq('empresa_id', empId()).order('nome'); S.lojas = lj || [];
    const { data: us, error } = await sb.from('profiles').select('*').eq('empresa_id', empId()).order('papel').order('nome'); if (error) throw error;
    const vendAtivos = await vendedoresAtivos();
    const lojaNome = id => (S.lojas.find(l => l.id === id) || {}).nome || '—';
    const meusPapeis = PODE_CRIAR[S.me.papel] || [];
    const podeVer = us;

    const blocoLojas = gestao() ? `
      <div class="cartao"><header><h2>Lojas</h2><span>Cada loja tem os seus gerentes e vendedores. Os “apelidos” são os nomes da loja como aparecem nas bases.</span></header>
      <div class="tabela-w"><table class="t"><thead><tr><th>Loja</th><th>Apelidos (separe por ;)</th><th>Status</th><th></th></tr></thead><tbody>
      ${S.lojas.map(l => `<tr data-loja="${l.id}"><td><b>${esc(l.nome)}</b></td>
        <td><input class="ap" value="${esc((l.apelidos || []).join('; '))}" aria-label="Apelidos de ${esc(l.nome)}"></td>
        <td><span class="pilula ${l.ativa ? 'ok' : 'off'}">${l.ativa ? 'Ativa' : 'Inativa'}</span></td>
        <td><div class="acoes"><button class="btn mini" data-a="salvar-loja">Salvar apelidos</button><button class="btn mini" data-a="alt-loja">${l.ativa ? 'Desativar' : 'Ativar'}</button></div></td></tr>`).join('')}
      </tbody></table></div>
      <div class="corpo"><form id="formLoja" class="grade"><div><label for="lojaNome">Nova loja</label><input id="lojaNome" required maxlength="60" placeholder="Ex.: Feira de Santana"></div>
        <div class="col2"><label for="lojaAp">Apelidos nas bases (opcional, separe por ;)</label><input id="lojaAp" placeholder="Ex.: FEIRA DE SANTANA (ABCD)"></div>
        <div><button class="btn principal" type="submit">Adicionar loja</button></div></form><p class="msg" id="lojaMsg" role="status"></p></div></div>` : '';

    const norm2 = x => norm(x);
    const temAcesso = nome => us.find(u => u.papel === 'vendedor' && norm2(u.vendedor_nome || u.nome) === norm2(nome));
    let blocoVend = '';
    if (vendAtivos.erro) blocoVend = `<div class="cartao"><header><h2>Vendedores do mês</h2></header><div class="corpo"><p class="nota">${esc(vendAtivos.erro)}</p></div></div>`;
    else {
      const grupos = S.lojas.filter(l => l.ativa).map(l => ({ l, v: vendAtivos.porLoja.get(l.id) || [] })).filter(g => g.v.length && (S.me.papel !== 'gerente' || g.l.id === S.me.loja_id));
      blocoVend = `<div class="cartao"><header><h2>Vendedores com vendas em ${esc(vendAtivos.mesTxt)}</h2><span>A lista vem das vendas lançadas. Só aparecem vendedores que venderam neste mês.</span></header>
        ${grupos.length ? grupos.map(g => `<h3 class="grupo-loja">${esc(g.l.nome)} · ${g.v.length}</h3><div class="corpo">${g.v.map(v => { const ac = temAcesso(v.nome);
          return `<div class="item-vend"><div><b>${esc(v.nome)}</b><small>${v.n} venda${v.n > 1 ? 's' : ''} no mês</small></div>
          ${ac ? `<span class="pilula ${ac.ativo ? 'ok' : 'off'}">${ac.ativo ? 'Com acesso' : 'Acesso inativo'}</span>` : `<button class="btn mini principal" data-a="novo-acesso" data-nome="${esc(v.nome)}" data-loja="${g.l.id}">Criar acesso</button>`}</div>`; }).join('')}</div>`).join('') : '<div class="corpo"><p class="nota">Nenhum vendedor com vendas neste mês ainda. Importe a base em “Importar dados”.</p></div>'}</div>`;
    }

    const opPapel = meusPapeis.map(p => `<option value="${p}">${ROTULO[p]}</option>`).join('');
    const opLoja = S.lojas.filter(l => l.ativa).map(l => `<option value="${l.id}">${esc(l.nome)}</option>`).join('');
    const blocoNovo = meusPapeis.length ? `
      <div class="cartao"><header><h2>Novo usuário</h2><span>${S.me.papel === 'dono' ? 'Você cadastra empresários, gerentes e vendedores.' : S.me.papel === 'admin' ? 'Você cadastra administradores, gerentes e vendedores da sua empresa.' : 'Você cadastra os vendedores da sua loja.'}</span></header>
      <div class="corpo"><form id="formUser" class="grade">
        <div><label for="uNomeN">Nome</label><input id="uNomeN" required maxlength="80"></div>
        <div><label for="uEmailN">E-mail (será o login)</label><input id="uEmailN" type="email" required></div>
        <div><label for="uPapelN">Perfil</label><select id="uPapelN">${opPapel}</select></div>
        <div id="boxLoja"${S.me.papel === 'gerente' ? ' hidden' : ''}><label for="uLojaN">Loja</label><select id="uLojaN">${opLoja}</select></div>
        <div><label for="uEntN">Como entregar o acesso</label><select id="uEntN"><option value="link">Link para criar a senha (recomendado)</option><option value="senha">Senha provisória</option></select></div>
        <div id="boxSenha" hidden><label for="uSenhaN">Senha provisória (mín. 8)</label><input id="uSenhaN" minlength="8" value="${senhaAleatoria()}"></div>
        <div class="col2"><label for="uVendN">Nome na base de vendas (opcional)</label><input id="uVendN" placeholder="Como o vendedor aparece nas planilhas"></div>
        <div><button class="btn principal" type="submit">Cadastrar</button></div></form>
        <p class="msg" id="userMsg" role="status"></p><div id="userOk"></div></div></div>` : '';

    const linhas = podeVer.map(u => {
      const eu = u.id === S.me.id;
      const gerivel = !eu && (PODE_CRIAR[S.me.papel] || []).includes(u.papel) && (S.me.papel !== 'gerente' || u.loja_id === S.me.loja_id);
      return `<tr data-id="${u.id}"><td><b>${esc(u.nome || '—')}</b><br><small style="color:var(--muted)">${esc(u.email || '')}</small></td>
        <td>${ROTULO[u.papel]}</td><td>${esc(u.loja_id ? lojaNome(u.loja_id) : 'Todas')}</td>
        <td><span class="pilula ${u.ativo ? 'ok' : 'off'}">${u.ativo ? 'Ativo' : 'Inativo'}</span></td>
        <td>${gerivel ? `<div class="acoes"><button class="btn mini" data-a="alt-user">${u.ativo ? 'Desativar' : 'Ativar'}</button><button class="btn mini" data-a="link-user">Link de acesso</button><button class="btn mini" data-a="senha-user">Redefinir senha</button></div>` : ''}</td></tr>`;
    }).join('');
    const blocoLista = `<div class="cartao"><header><h2>Usuários</h2><span>${S.me.papel === 'gerente' ? 'Equipe da sua loja' : 'Quem você enxerga'}</span></header>
      <div class="tabela-w"><table class="t"><thead><tr><th>Nome</th><th>Perfil</th><th>Loja</th><th>Status</th><th></th></tr></thead><tbody>${linhas || '<tr><td colspan="5">Nenhum usuário ainda.</td></tr>'}</tbody></table></div></div>`;

    $('#palco').innerHTML = `<div class="pagina">${blocoVend}${blocoLojas}${blocoNovo}${blocoLista}</div>`;
    S.cadUsers = us;
    ligarCadastros();
  } catch (e) { aviso('Não consegui abrir os cadastros', esc(msgErro(e))); }
}

function caixaLink(link, nome) {
  const txt = 'Olá' + (nome ? ', ' + nome : '') + '! Seu acesso ao painel está pronto. Abra este link para criar a sua senha: ' + link;
  return `<div class="destaque">Acesso criado. Envie este link para ${esc(nome || 'a pessoa')} (vale por pouco tempo e só pode ser usado uma vez):
    <div class="linkbox"><input readonly value="${esc(link)}" aria-label="Link de acesso"><button class="btn mini" type="button" data-copiar="${esc(link)}">Copiar</button>
    <a class="btn mini" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(txt)}">Enviar por WhatsApp</a></div></div>`;
}
function ligarCopiar() {
  document.querySelectorAll('[data-copiar]').forEach(b => { if (b._lig) return; b._lig = 1; b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(b.dataset.copiar); b.textContent = 'Copiado ✓'; } catch (e) { const i = b.parentElement.querySelector('input'); if (i) { i.select(); } b.textContent = 'Selecione e copie'; } }); });
}
/* vendedores que venderam no último mês da base, por loja */
async function vendedoresAtivos() {
  try {
    const raw = await lerDataset(gestao() ? 'ritmo' : 'ritmo:' + S.me.loja_id);
    if (!raw || !raw.recs || !raw.recs.length) return { erro: 'A base de vendas ainda não foi importada. Vá em “Importar dados”.' };
    const L = raw.lojas || [], V = raw.vendedores || [];
    const mes = raw.recs.reduce((a, r) => r[0] > a ? r[0] : a, '').slice(0, 7);
    const regras = (raw.regrasLoja || []).map(r => ({ loja: r.loja, desde: r.desde || '0000-00-00', vends: (r.vendedores || []).map(v => String(v).toUpperCase()) }));
    const lojaDe = (vend, ds, loja) => { const v = String(vend).toUpperCase(); for (const r of regras) { if (r.vends.indexOf(v) >= 0 && ds >= r.desde) return r.loja; } return loja; };
    const fora = new Set((raw.foraQuadro || []).map(v => String(v).toUpperCase()));
    const idLoja = new Map(); S.lojas.forEach(l => [l.nome].concat(l.apelidos || []).forEach(a => idLoja.set(norm(a), l.id)));
    const cont = new Map();
    for (const r of raw.recs) {
      if (r[0].slice(0, 7) !== mes) continue;
      const nome = V[r[2]]; if (!nome || fora.has(String(nome).toUpperCase())) continue;
      const lid = idLoja.get(norm(lojaDe(nome, r[0], L[r[1]]))); if (!lid) continue;
      const k = lid + '|' + nome; cont.set(k, (cont.get(k) || 0) + 1);
    }
    const porLoja = new Map();
    cont.forEach((n, k) => { const i = k.indexOf('|'), lid = k.slice(0, i), nome = k.slice(i + 1); if (!porLoja.has(lid)) porLoja.set(lid, []); porLoja.get(lid).push({ nome, n }); });
    porLoja.forEach(a => a.sort((x, y) => y.n - x.n));
    const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
    return { porLoja, mesTxt: MES[+mes.slice(5) - 1] + '/' + mes.slice(0, 4) };
  } catch (e) { return { erro: 'Não consegui ler as vendas: ' + msgErro(e) }; }
}
function abrirDlgAcesso(nome, lojaId) {
  let d = document.getElementById('dlgAcesso');
  if (!d) { d = document.createElement('dialog'); d.id = 'dlgAcesso'; document.body.appendChild(d); }
  const loja = (S.lojas.find(l => l.id === lojaId) || {}).nome || '';
  d.innerHTML = `<form method="dialog" class="dlg" id="formAcesso"><h2>Criar acesso</h2><p class="sub">${esc(nome)} · ${esc(loja)}</p>
    <label for="acEmail">E-mail do vendedor (será o login)</label><input id="acEmail" type="email" required inputmode="email">
    <label for="acEnt">Como entregar</label><select id="acEnt"><option value="link">Link para criar a senha (recomendado)</option><option value="senha">Senha provisória</option></select>
    <div id="acSenhaBox" hidden><label for="acSenha">Senha provisória</label><input id="acSenha" value="${senhaAleatoria()}"></div>
    <p class="msg" id="acMsg" role="alert"></p><div id="acOk"></div>
    <div class="linha"><button class="btn principal" type="submit" id="acGo">Criar acesso</button><button class="btn" type="button" id="acFechar">Fechar</button></div></form>`;
  d.showModal();
  $('#acEnt', d).addEventListener('change', e => { $('#acSenhaBox', d).hidden = e.target.value !== 'senha'; });
  $('#acFechar', d).addEventListener('click', () => { d.close(); abrirCadastros(); });
  $('#formAcesso', d).addEventListener('submit', async (e) => {
    e.preventDefault(); const m = $('#acMsg', d); m.textContent = ''; $('#acGo', d).disabled = true;
    const porLink = $('#acEnt', d).value === 'link', email = $('#acEmail', d).value.trim(), senha = $('#acSenha', d).value;
    try {
      const r = await chamarUsuarios({ acao: porLink ? 'convidar' : 'criar', nome, email, senha, papel: 'vendedor', loja_id: lojaId, vendedor_nome: nome });
      $('#acOk', d).innerHTML = r && r.link ? caixaLink(r.link, nome) : `<div class="destaque">Acesso criado. Login <code>${esc(email)}</code> · senha provisória <code>${esc(senha)}</code></div>`;
      ligarCopiar(); $('#acGo', d).hidden = true;
    } catch (err) { m.textContent = msgErro(err); $('#acGo', d).disabled = false; }
  });
}

function ligarCadastros() {
  const sync = () => { const p = $('#uPapelN'); if (p) { const vend = p.value === 'vendedor'; $('#uVendN').closest('div').hidden = !vend; if ($('#boxLoja') && S.me.papel !== 'gerente') $('#boxLoja').hidden = p.value === 'admin'; } };
  if ($('#uPapelN')) { $('#uPapelN').addEventListener('change', sync); sync(); }

  const fl = $('#formLoja');
  if (fl) fl.addEventListener('submit', async (e) => {
    e.preventDefault(); const m = $('#lojaMsg'); m.className = 'msg'; m.textContent = '';
    const nome = $('#lojaNome').value.trim();
    const ap = $('#lojaAp').value.split(';').map(s => s.trim()).filter(Boolean);
    const { error } = await sb.from('lojas').insert({ empresa_id: empId(), nome, apelidos: ap.includes(nome) ? ap : [nome].concat(ap) });
    if (error) { m.textContent = /duplicate/i.test(error.message) ? 'Já existe uma loja com esse nome.' : msgErro(error); return; }
    abrirCadastros();
  });

  const fu = $('#formUser');
  if (fu) fu.addEventListener('submit', async (e) => {
    e.preventDefault(); const m = $('#userMsg'); m.className = 'msg'; m.textContent = 'Cadastrando…'; $('#userOk').innerHTML = '';
    const porLink = $('#uEntN').value === 'link';
    const corpo = { acao: porLink ? 'convidar' : 'criar', nome: $('#uNomeN').value.trim(), email: $('#uEmailN').value.trim(), senha: $('#uSenhaN').value,
      papel: $('#uPapelN').value, loja_id: S.me.papel === 'gerente' ? S.me.loja_id : ($('#uLojaN').value || null), vendedor_nome: $('#uVendN').value.trim() || null };
    try {
      const r = await chamarUsuarios(corpo);
      m.textContent = '';
      const html = r && r.link ? caixaLink(r.link, corpo.nome) : `<div class="destaque">Usuário cadastrado. Envie estes dados para ele: login <code>${esc(corpo.email)}</code> · senha provisória <code>${esc(corpo.senha)}</code></div>`;
      await abrirCadastros(); $('#userOk').innerHTML = html; ligarCopiar();
    } catch (err) { m.textContent = msgErro(err); }
  });
  const es = $('#uEntN'); if (es) es.addEventListener('change', () => { $('#boxSenha').hidden = es.value !== 'senha'; });

  if (S._cadH) $('#palco').removeEventListener('click', S._cadH);
  S._cadH = async (e) => {
    const b = e.target.closest('button[data-a]'); if (!b) return;
    const tr = b.closest('tr'), a = b.dataset.a;
    try {
      if (a === 'salvar-loja') {
        const ap = tr.querySelector('.ap').value.split(';').map(s => s.trim()).filter(Boolean);
        const { error } = await sb.from('lojas').update({ apelidos: ap }).eq('id', tr.dataset.loja); if (error) throw error;
        b.textContent = 'Salvo ✓'; setTimeout(() => b.textContent = 'Salvar apelidos', 1500);
      } else if (a === 'alt-loja') {
        const l = S.lojas.find(x => x.id === tr.dataset.loja);
        const { error } = await sb.from('lojas').update({ ativa: !l.ativa }).eq('id', l.id); if (error) throw error; abrirCadastros();
      } else if (a === 'alt-user') {
        const { data: u } = await sb.from('profiles').select('ativo').eq('id', tr.dataset.id).maybeSingle();
        const { error } = await sb.from('profiles').update({ ativo: !u.ativo }).eq('id', tr.dataset.id); if (error) throw error; abrirCadastros();
      } else if (a === 'novo-acesso') {
        abrirDlgAcesso(b.dataset.nome, b.dataset.loja);
      } else if (a === 'link-user') {
        const r = await chamarUsuarios({ acao: 'gerar_link', id: tr.dataset.id });
        const u = (S.cadUsers || []).find(x => x.id === tr.dataset.id) || {};
        let box = document.getElementById('userOk'); if (box) { box.innerHTML = caixaLink(r.link, u.nome); ligarCopiar(); box.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
      } else if (a === 'senha-user') {
        const nova = prompt('Nova senha para este usuário (mínimo 8 caracteres):', senhaAleatoria());
        if (!nova) return;
        await chamarUsuarios({ acao: 'redefinir_senha', id: tr.dataset.id, senha: nova });
        alert('Senha redefinida. Informe a nova senha ao usuário:\n\n' + nova);
      }
    } catch (err) { alert(msgErro(err)); }
  };
  $('#palco').addEventListener('click', S._cadH);
}

iniciar();

/* ====================== editor de dias úteis ====================== */
const DU_MESES = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
let duV = { y: 0, m: 0, ov: {}, du: null };
function duNovo(ov) { const f = new Function(duSrc(ov) + 'return window.DU;'); return f(); }
function abrirDias() {
  const h = new Date(); duV.y = h.getFullYear(); duV.m = h.getMonth() + 1;
  duV.ov = Object.assign({}, S.diasUteis || {}); $('#duMsg').textContent = '';
  duDesenha(); $('#dlgDias').showModal();
}
function duDesenha() {
  const du = duNovo(duV.ov), y = duV.y, m = duV.m, dim = new Date(y, m, 0).getDate(), ini = new Date(y, m - 1, 1).getDay();
  $('#duMesTit').textContent = DU_MESES[m - 1] + ' ' + y;
  let h = ['D','S','T','Q','Q','S','S'].map(x => `<span class="du-h">${x}</span>`).join('');
  for (let i = 0; i < ini; i++) h += '<span></span>';
  for (let d = 1; d <= dim; d++) {
    const k = du.key(y, m, d), man = duV.ov[k] !== undefined, w = du.peso(y, m, d), fer = du.feriado(y, m, d);
    h += `<button type="button" class="du-c${man ? ' man' : ''}${w === 0 ? ' zero' : ''}" data-k="${k}" data-d="${d}" title="${fer ? 'Feriado' : ''}"><i>${d}</i><b>${du.fmt(w)}</b></button>`;
  }
  $('#duGrade').innerHTML = h;
  $('#duRes').textContent = 'Total do mês: ' + du.fmt(du.soma(y, m, 1, dim)) + ' dias úteis';
}
$('#duGrade').addEventListener('click', e => {
  const b = e.target.closest('.du-c'); if (!b) return;
  const k = b.dataset.k, d = +b.dataset.d, du = duNovo(duV.ov), au = du.auto(duV.y, duV.m, d);
  const ciclo = [1, 0.5, 0], nx = ciclo[(ciclo.indexOf(du.peso(duV.y, duV.m, d)) + 1) % 3];
  if (nx === au) delete duV.ov[k]; else duV.ov[k] = nx;
  duDesenha();
});
$('#duAnt').addEventListener('click', () => { duV.m--; if (duV.m < 1) { duV.m = 12; duV.y--; } duDesenha(); });
$('#duProx').addEventListener('click', () => { duV.m++; if (duV.m > 12) { duV.m = 1; duV.y++; } duDesenha(); });
$('#duLimpaMes').addEventListener('click', () => {
  const pre = duV.y + '-' + String(duV.m).padStart(2, '0') + '-';
  Object.keys(duV.ov).forEach(k => { if (k.startsWith(pre)) delete duV.ov[k]; }); duDesenha();
});
$('#duFechar').addEventListener('click', () => $('#dlgDias').close());
$('#duSalvar').addEventListener('click', async () => {
  $('#duMsg').textContent = 'Salvando…';
  const { error } = await sb.from('app_config').upsert({ empresa_id: empId(), chave: 'dias_uteis', valor: { ov: duV.ov }, atualizado_em: new Date().toISOString() }, { onConflict: 'empresa_id,chave' });
  if (error) { $('#duMsg').textContent = 'Não consegui salvar: ' + msgErro(error); return; }
  S.diasUteis = Object.assign({}, duV.ov); $('#dlgDias').close();
  irPara(S.aba);
});
})();
