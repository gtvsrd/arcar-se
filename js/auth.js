/**
 * Entrada da equipe (janela modal): login de administradores e criadores, primeiro acesso e "esqueci a senha"
 */

/**
 * Verificação contra robôs (Cloudflare Turnstile) na janela de login. Só existe se js/config.js tiver a chave do site.
 * Enquanto a janela está aberta, o Turnstile confere o navegador sozinho e entrega um código; quase sempre a pessoa não
 * vê nada (só aparece uma caixa se ele precisar de um clique). O código vai junto com Entrar, Primeiro acesso e Esqueci
 * a senha, e é o Supabase que confere. Cada código vale para uma tentativa: depois de usar, pede-se outro.
 * O programa do Turnstile só é baixado quando a janela abre: visitantes comuns não o carregam.
 */
const captcha = (function () {
  const chave = typeof TURNSTILE_SITEKEY === 'string' ? TURNSTILE_SITEKEY.trim() : '';
  let baixando = null; // o programa do Turnstile, baixado uma vez
  let id = null; // widget desenhado na janela
  let pronto = null; // a verificação sendo desenhada (baixar o programa e montar o widget)
  let codigo = '';
  let usado = false;
  const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const baixar = () =>
    (baixando ??= new Promise((ok, falha) => {
      const s = document.createElement('script');
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      s.async = true;
      s.onload = ok;
      s.onerror = () => {
        baixando = null; // sem rede ou bloqueado: tenta de novo na próxima abertura
        s.remove();
        falha();
      };
      document.head.appendChild(s);
    }));
  return {
    ligado: !!chave,
    /** Janela aberta: desenha a verificação dentro de `box` e começa a conferir. */
    mostrar(box) {
      if (!chave || !box || id !== null || pronto) return;
      pronto = this.desenhar(box).finally(() => (pronto = null));
    },
    async desenhar(box) {
      try {
        await baixar();
        const janela = box.closest('dialog');
        if (id !== null || !box.isConnected || !window.turnstile || (janela && !janela.open)) return; // fechou enquanto baixava
        id = window.turnstile.render(box, {
          sitekey: chave,
          theme: typeof currentTheme === 'function' ? currentTheme() : 'auto',
          language: 'pt-br',
          size: 'flexible',
          appearance: 'interaction-only', // só aparece se precisar de um clique
          callback: (t) => (codigo = t),
          'expired-callback': () => (codigo = ''),
          'error-callback': () => ((codigo = ''), true), // true: o erro foi tratado aqui (o Turnstile tenta de novo sozinho)
        });
      } catch (e) {
        /* sem a verificação: se o Supabase a exigir, a tela avisa ao tentar entrar */
      }
    },
    /** Janela fechada: tira a verificação (a próxima abertura começa do zero). */
    tirar() {
      if (id !== null && window.turnstile) window.turnstile.remove(id);
      id = null;
      codigo = '';
    },
    /** Código para a próxima chamada. Se a conferência ainda não terminou, espera um pouco por ela. */
    async pegar() {
      if (!chave) return undefined;
      if (pronto) await Promise.race([pronto, espera(8000)]); // ainda baixando o programa
      for (let i = 0; i < 40 && !codigo && id !== null; i++) await espera(200);
      usado = true;
      return codigo || undefined;
    },
    /** Depois de uma tentativa: o código usado não vale mais, pede outro. */
    renovar() {
      if (!usado) return;
      usado = false;
      codigo = '';
      if (id !== null && window.turnstile) window.turnstile.reset(id);
    },
  };
})();

/**
 * Liga os eventos da janela de login.
 * `aoEntrar(papel)`: o que fazer depois de entrar. Sem ele (no app), redesenha a tela atual.
 */
function initAuth({ aoEntrar } = {}) {
  const ok = $('#lok'),
    first = $('#lfirst'),
    forgot = $('#lforgot');
  let mode = 'login'; // 'login' | 'first' | 'forgot'

  // alterna entre "Entrar", "Primeiro acesso" e "Esqueci a senha"
  const setMode = (m) => {
    mode = m;
    $('#ltitle').textContent = { login: 'Entrar', first: 'Primeiro acesso de criador', forgot: 'Esqueci a senha' }[m];
    $('#lhelp').hidden = m === 'login';
    $('#lhelp').textContent =
      m === 'first'
        ? 'Use o e-mail que o administrador liberou e escolha uma senha. Depois confirme pelo link que chegar no seu e-mail.'
        : m === 'forgot'
          ? 'Informe o e-mail da sua conta. Enviaremos um link para você criar uma nova senha.'
          : '';
    $('#plabel').hidden = $('#p').hidden = m === 'forgot';
    ok.textContent = { login: 'Entrar', first: 'Criar acesso', forgot: 'Enviar link' }[m];
    first.textContent = m === 'first' ? 'Já tenho acesso' : 'Primeiro acesso';
    forgot.textContent = m === 'forgot' ? 'Voltar para entrar' : 'Esqueci a senha';
    $('#p').autocomplete = m === 'first' ? 'new-password' : 'current-password';
    $('#lerr').textContent = '';
    $('#lerr').classList.remove('ok');
  };
  first.onclick = () => setMode(mode === 'first' ? 'login' : 'first');
  forgot.onclick = () => setMode(mode === 'forgot' ? 'login' : 'forgot');
  $('#dlg').addEventListener('close', () => setMode('login'));
  // verificação contra robôs: acompanha a janela (aberta: confere; fechada: sai)
  const dlg = $('#dlg');
  const verificacao = () => (dlg.open ? captcha.mostrar($('#lcap')) : captcha.tirar());
  new MutationObserver(verificacao).observe(dlg, { attributes: true, attributeFilter: ['open'] });
  verificacao();

  ok.onclick = async () => {
    ok.disabled = true;
    const err = $('#lerr');
    err.textContent = '';
    err.classList.remove('ok');
    try {
      const email = $('#u').value.trim(),
        pass = $('#p').value;
      if (mode === 'forgot') {
        if (!email) err.textContent = 'Informe o e-mail da sua conta.';
        else {
          await sendPasswordReset(email, await captcha.pegar());
          err.classList.add('ok');
          err.textContent = 'Se este e-mail tiver acesso, enviamos um link para criar uma nova senha. Confira também o spam.';
        }
      } else if (mode === 'first') {
        if (!email || pass.length < 6) err.textContent = 'Informe o e-mail e uma senha de pelo menos 6 caracteres.';
        else {
          await firstAccess(email, pass, await captcha.pegar());
          err.classList.add('ok');
          err.textContent = 'Enviamos um e-mail de confirmação. Clique no link dele e depois use "Entrar".';
        }
      } else {
        const r = await login(email, pass, await captcha.pegar());
        if (r === 'admin' || r === 'creator') {
          $('#dlg').close();
          $('#p').value = '';
          toast(r === 'admin' ? 'Bem-vindo, administrador' : 'Bem-vindo');
          if (aoEntrar) aoEntrar(r);
          else if (loginReturn) {
            const back = loginReturn;
            loginReturn = '';
            location.href = back; // volta para a página de onde clicou em Entrar
          } else {
            if (location.hash.startsWith('#/entrar')) history.replaceState(null, '', location.pathname + '#/');
            route();
          }
        } else if (r === 'semacesso')
          err.textContent = 'Este e-mail ainda não foi liberado. Peça ao administrador para liberar o acesso.';
        else err.textContent = 'E-mail ou senha incorretos.';
      }
    } catch (e) {
      err.textContent =
        e && (e.status === 429 || /rate.?limit/i.test(e.code || e.message || ''))
          ? 'Muitas tentativas seguidas. Aguarde alguns minutos e tente de novo.'
          : erroDeVerificacao(e)
            ? captcha.ligado
              ? 'A verificação de segurança não terminou. Aguarde alguns segundos e tente de novo. Se continuar, recarregue a página.'
              : 'Não foi possível concluir a verificação de segurança. Recarregue a página e tente de novo.'
            : 'Não foi possível concluir. Tente novamente.';
    }
    captcha.renovar(); // o código da verificação vale para uma tentativa só
    ok.disabled = false;
  };
  $('#u').onkeydown = $('#p').onkeydown = (e) => {
    if (e.key === 'Enter') ok.click();
  };
  $('#lcancel').onclick = () => $('#dlg').close();
}

/** Para onde voltar depois do login (página gerada de onde a pessoa clicou em Entrar). Só aceita caminhos deste site. */
let loginReturn = '';

/** Rota #/entrar[/caminho]: mostra a página inicial com a janela de login aberta. */
function openLogin(back) {
  // só caminhos deste site: começa com uma barra só e não tem barra invertida (o navegador lê "/\" como "//", outro site)
  loginReturn = /^\/(?![\/\\])[^\s\\]*$/.test(back || '') ? back : '';
  if (staff()) {
    // já está logado: volta direto
    if (loginReturn) location.href = loginReturn;
    else location.replace('#/');
    return;
  }
  home();
  $('#lerr').textContent = '';
  $('#dlg').showModal();
  $('#u').focus();
  $('#dlg').addEventListener(
    'close',
    () => {
      if (!staff() && location.hash.startsWith('#/entrar')) history.replaceState(null, '', location.pathname + '#/');
    },
    { once: true },
  );
}
