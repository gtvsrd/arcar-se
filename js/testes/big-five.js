/**
 * Big Five: nomes e textos dos traços, escala de resposta e pontuação.
 * Pontuação (guia do IPIP): itens com chave +1 valem a resposta (1 a 5); com chave -1, valem 6 - resposta.
 * A soma dos itens de cada traço vira um percentil pela tabela de normas do teste.
 */

/** Ordem de exibição dos resultados: O, C, E, A, N (a sigla OCEAN). */
const BIG5_ORDEM = ['O', 'C', 'E', 'A', 'N'];

/** Escala de resposta: o quanto a frase descreve a pessoa (formato original do IPIP). */
const BIG5_ESCALA = ['Não me descreve', 'Me descreve pouco', 'Em parte', 'Me descreve bem', 'Me descreve muito bem'];

/**
 * Traços. `faixas`: textos provisórios por faixa de percentil (abaixo de 30, de 30 a 70, acima de 70).
 * Os textos completos da devolutiva entram numa etapa seguinte.
 */
const BIG5_TRACOS = {
  O: {
    nome: 'Abertura à experiência',
    sobre: 'curiosidade, imaginação e interesse por ideias novas',
    faixas: [
      'Você tende a preferir o que é conhecido e prático, com ideias concretas e caminhos já testados.',
      'Você equilibra curiosidade e praticidade: topa novidades, mas também valoriza o que já funciona.',
      'Você tende a ter muita curiosidade e imaginação, e a se interessar por ideias novas, arte e reflexões.',
    ],
  },
  C: {
    nome: 'Conscienciosidade',
    sobre: 'organização, disciplina e senso de responsabilidade',
    faixas: [
      'Você tende a agir de forma mais flexível e espontânea; planejar e seguir rotinas pode custar mais esforço.',
      'Você consegue se organizar quando precisa, sem rigidez.',
      'Você tende a planejar, cumprir o que combina e cuidar dos detalhes.',
    ],
  },
  E: {
    nome: 'Extroversão',
    sobre: 'energia social, sociabilidade e entusiasmo',
    faixas: [
      'Você tende a preferir ambientes calmos e grupos pequenos, e recarrega as energias com tempo para si.',
      'Você transita bem entre momentos com outras pessoas e momentos a sós.',
      'Você tende a ganhar energia com outras pessoas, puxar conversa e gostar de estar em grupo.',
    ],
  },
  A: {
    nome: 'Amabilidade',
    sobre: 'cooperação, empatia e confiança nos outros',
    faixas: [
      'Você tende a agir de forma mais direta e a defender seus pontos de vista, mesmo quando isso gera atrito.',
      'Você coopera com facilidade, mas também sabe se posicionar quando precisa.',
      'Você tende a se importar com os outros, buscar harmonia e oferecer ajuda.',
    ],
  },
  N: {
    nome: 'Neuroticismo',
    sobre: 'a intensidade com que você sente estresse, preocupação e emoções difíceis',
    faixas: [
      'Você tende a manter a calma sob pressão e a se recuperar rápido das chateações.',
      'Você sente o estresse do dia a dia numa medida comum: às vezes abala, mas passa.',
      'Você tende a sentir preocupação, estresse e mudanças de humor com mais intensidade. Isso não é um diagnóstico; se estiver pesando, conversar com alguém de confiança ou com um psicólogo ajuda.',
    ],
  },
};

/** Rótulos das faixas de percentil. */
const BIG5_FAIXAS = ['Mais baixo', 'Na média', 'Mais alto'];
/** Faixa de um percentil: 0 (abaixo de 30), 1 (30 a 70) ou 2 (acima de 70). */
const big5Faixa = (p) => (p < 30 ? 0 : p > 70 ? 2 : 1);

/**
 * Soma por traço. `itens`: [{ t, k }]; `respostas`: números de 1 a 5 na mesma ordem dos itens.
 * Devolve { O: { soma, n, media }, … } (só traços com todos os itens respondidos).
 */
function big5Pontuar(itens, respostas) {
  const r = {};
  itens.forEach((it, i) => {
    const v = respostas[i];
    const g = (r[it.t] ??= { soma: 0, n: 0, total: 0 });
    g.total++;
    if (!(v >= 1 && v <= 5)) return;
    g.soma += it.k === 1 ? v : 6 - v;
    g.n++;
  });
  for (const t in r) {
    if (r[t].n < r[t].total) delete r[t];
    else r[t].media = r[t].soma / r[t].n;
  }
  return r;
}
