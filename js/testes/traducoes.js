/**
 * Traduções das frases dos testes que o administrador editou no site (supabase/migracoes/13-traducoes-dos-testes.sql).
 * A tradução de cada frase fica no código (js/testes/*-itens.js, campo `txt`); as frases mudadas no site vêm do
 * banco e passam por cima. O texto do código fica guardado em `txt0`, para comparar e para voltar a ele.
 * Cada frase salva sobe a revisão da tradução do teste: a versão mostrada fica "pt-BR-0.1-r3", por exemplo.
 *
 * Depende de: api.js (sb, admin) e rapido-itens.js.
 */

/** Testes com tradução editável: frases e versão da tradução no código. */
function trdTestes() {
  return {
    rapido: { itens: TESTE_RAPIDO_ITENS, versao: TESTE_RAPIDO_VERSAO },
  };
}

/** Estado carregado do banco: revisão de cada teste e as frases mudadas (teste → item → { texto, em }). */
const TRD = { revisao: {}, mudadas: {}, erro: false, promessa: null };

/** Versão da tradução de um teste: a do código mais a revisão feita no site. */
function trdVersao(teste) {
  const t = trdTestes()[teste];
  const r = TRD.revisao[teste] || 0;
  return t ? t.versao + (r ? `-r${r}` : '') : '';
}

/** Põe nas frases a redação do banco (ou a do código, se a frase não foi mudada). */
function trdAplicar() {
  for (const [teste, t] of Object.entries(trdTestes())) {
    const mud = TRD.mudadas[teste] || {};
    for (const it of t.itens) {
      if (it.txt0 === undefined) it.txt0 = it.txt;
      it.txt = mud[it.id] ? mud[it.id].texto : it.txt0;
    }
  }
}

/**
 * Busca no banco as frases mudadas (uma vez por visita; `forcar` busca de novo). Sem banco, sem a migração 13 ou
 * se o banco demorar mais de 4 segundos, o teste segue com o texto do código.
 */
function trdCarregar(forcar = false) {
  if (TRD.promessa && !forcar) return TRD.promessa;
  const buscar = async () => {
    if (!sb) throw new Error('sem banco');
    const [f, r] = await Promise.all([
      sb.from('teste_traducoes').select('teste,item,texto,updated_at'),
      sb.from('teste_traducoes_revisao').select('teste,revisao'),
    ]);
    if (f.error || r.error) throw f.error || r.error;
    TRD.mudadas = {};
    for (const x of f.data) (TRD.mudadas[x.teste] ??= {})[x.item] = { texto: x.texto, em: x.updated_at };
    TRD.revisao = Object.fromEntries(r.data.map((x) => [x.teste, x.revisao]));
    TRD.erro = false;
  };
  const limite = new Promise((_, nao) => setTimeout(() => nao(new Error('demorou')), 4000));
  TRD.promessa = Promise.race([buscar(), limite])
    .catch(() => {
      TRD.erro = true;
    })
    .then(trdAplicar);
  return TRD.promessa;
}

/** Junta espaços repetidos e tira os das pontas (o banco faz o mesmo ao salvar). */
const trdLimpar = (s) => String(s || '').replace(/\s+/g, ' ').trim();

/**
 * Salva a redação de uma frase (só o administrador). Texto vazio ou igual ao do código = volta ao texto do código.
 * Devolve a revisão nova da tradução do teste.
 */
async function trdSalvar(teste, it, texto) {
  const limpo = trdLimpar(texto);
  const p = limpo && limpo !== it.txt0 ? limpo : null;
  const { data, error } = await sb.rpc('salvar_traducao', { p_teste: teste, p_item: it.id, p_texto: p });
  if (error) throw error;
  const mud = (TRD.mudadas[teste] ??= {});
  if (p) mud[it.id] = { texto: p, em: new Date().toISOString() };
  else delete mud[it.id];
  TRD.revisao[teste] = data;
  it.txt = p || it.txt0;
  return data;
}

/** Histórico de uma frase, da mudança mais nova para a mais antiga (só o administrador lê). */
async function trdHistorico(teste, item) {
  const { data, error } = await sb
    .from('teste_traducoes_historico')
    .select('antes,depois,revisao,changed_at')
    .eq('teste', teste)
    .eq('item', item)
    .order('changed_at', { ascending: false });
  if (error) throw error;
  return data;
}
