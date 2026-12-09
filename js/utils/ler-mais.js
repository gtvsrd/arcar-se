/**
 * "Ler mais" nos cards dos escritores (página Escritores e fim dos artigos): o card tem altura fixa e a apresentação
 * é cortada com "…"; quando há texto cortado, aparece "Ler mais", que abre o card para baixo com o texto inteiro
 * ("Ler menos" fecha). Funciona no app e nas páginas geradas: acha os cards sozinho, mesmo quando o app redesenha a tela.
 * O visual fica em css/escritores.css (procure por "Ler mais").
 */
(function () {
  const reduz = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** Mostra o botão só quando a apresentação está cortada (ou o card está aberto). */
  function conferir(card) {
    const bio = card.querySelector('.writer-bio');
    const btn = card.querySelector('.wr-mais');
    if (!bio || !btn) return;
    btn.hidden = !card.classList.contains('aberto') && bio.scrollHeight <= bio.clientHeight + 1;
  }

  const obs = window.ResizeObserver ? new ResizeObserver((es) => es.forEach((e) => conferir(e.target.closest('.writer')))) : null;
  function ligar(raiz) {
    (raiz.querySelectorAll ? raiz.querySelectorAll('.writer') : []).forEach((card) => {
      if (card._lerMais) return;
      card._lerMais = true;
      conferir(card);
      const bio = card.querySelector('.writer-bio');
      if (obs && bio) obs.observe(bio);
    });
  }

  /** Abre ou fecha o card, animando a altura. */
  function alternar(card) {
    const btn = card.querySelector('.wr-mais');
    const de = card.getBoundingClientRect().height;
    const abrir = !card.classList.contains('aberto');
    card.classList.toggle('aberto', abrir);
    btn.textContent = abrir ? 'Ler menos' : 'Ler mais';
    btn.setAttribute('aria-expanded', String(abrir));
    const ate = card.getBoundingClientRect().height;
    if (!reduz() && card.animate) {
      card.style.overflow = 'hidden';
      card.animate([{ height: de + 'px' }, { height: ate + 'px' }], { duration: 320, easing: 'cubic-bezier(.2, .7, .2, 1)' }).onfinish = () =>
        (card.style.overflow = '');
    }
    conferir(card);
  }

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.writer .wr-mais');
    if (btn) alternar(btn.closest('.writer'));
  });

  const iniciar = () => {
    ligar(document);
    new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => n.nodeType === 1 && ligar(n.matches && n.matches('.writer') ? n.parentNode : n)))).observe(
      document.body,
      { childList: true, subtree: true },
    );
    // a fonte do site chega depois e muda o tamanho do texto: confere de novo
    document.fonts && document.fonts.ready.then(() => document.querySelectorAll('.writer').forEach(conferir));
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
