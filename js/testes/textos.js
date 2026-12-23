/**
 * Textos das páginas dos testes que o administrador editou no site (supabase/migracoes/14-textos-dos-testes.sql).
 * O texto original fica em js/testes/textos-padrao.js; os campos mudados no site vêm do banco e passam por cima.
 *
 * Depende de: api.js (sb), helpers.js (esc), markdown.js (md), rich-editor.js (htmlToMd) e textos-padrao.js.
 */

/** Estado carregado do banco: campos mudados (página → campo → texto). */
const TXT = { mudados: {}, erro: false, promessa: null };

/** Texto original de um campo (`corpo` é o conteúdo com formatação). */
const txtOriginal = (pagina, campo) => (campo === 'corpo' ? TXT_PADRAO[pagina].corpo : TXT_PADRAO[pagina].campos[campo].texto);

/** Texto que vale agora: o do banco, se o campo foi mudado (mesmo que esteja vazio), ou o original. */
const txt = (pagina, campo) => (TXT.mudados[pagina] || {})[campo] ?? txtOriginal(pagina, campo);

/**
 * Busca no banco os textos mudados (uma vez por visita; `forcar` busca de novo). Sem banco, sem a migração 14 ou se o
 * banco demorar mais de 4 segundos, as páginas seguem com o texto original.
 */
function txtCarregar(forcar = false) {
  if (TXT.promessa && !forcar) return TXT.promessa;
  const buscar = async () => {
    if (!sb) throw new Error('sem banco');
    const { data, error } = await sb.from('teste_textos').select('pagina,campo,texto');
    if (error) throw error;
    return data;
  };
  const limite = new Promise((_, nao) => setTimeout(() => nao(new Error('demorou')), 4000));
  TXT.promessa = Promise.race([buscar(), limite]).then(
    (linhas) => {
      TXT.mudados = {};
      for (const x of linhas) (TXT.mudados[x.pagina] ??= {})[x.campo] = x.texto;
      TXT.erro = false;
    },
    () => {
      TXT.erro = true;
    },
  );
  return TXT.promessa;
}

/**
 * HTML do conteúdo de uma página, com as partes automáticas no lugar. `blocos` (tabelas e listas) só entram quando
 * estão sozinhas num parágrafo; `valores` entram no meio do texto. Os dois já vêm como HTML.
 */
function txtCorpoHTML(pagina, { blocos = {}, valores = {} } = {}) {
  return md(txt(pagina, 'corpo'))
    .replace(/<p[^>]*>\s*\[\[([a-z-]+)\]\]\s*<\/p>/g, (tudo, k) => blocos[k] ?? tudo)
    .replace(/\[\[([a-z-]+)\]\]/g, (tudo, k) => valores[k] ?? tudo);
}

/** Markdown como o editor visual o devolve, para comparar textos sem contar diferenças só de escrita. */
function txtNormal(t) {
  const d = document.createElement('div');
  d.innerHTML = md(t);
  return htmlToMd(d);
}

/** Salva os campos de uma página (só o administrador): { campo: texto }, com nulo para voltar ao original. */
async function txtSalvar(pagina, campos) {
  const { error } = await sb.rpc('salvar_textos_teste', { p_pagina: pagina, p_textos: campos });
  if (error) throw error;
  const m = (TXT.mudados[pagina] ??= {});
  for (const [campo, texto] of Object.entries(campos)) {
    if (texto === null) delete m[campo];
    else m[campo] = texto;
  }
}

/** As últimas mudanças de uma página, da mais nova para a mais antiga (só o administrador lê). */
async function txtHistorico(pagina) {
  const { data, error } = await sb
    .from('teste_textos_historico')
    .select('campo,antes,changed_at')
    .eq('pagina', pagina)
    .order('changed_at', { ascending: false })
    .limit(30);
  if (error) throw error;
  return data;
}
