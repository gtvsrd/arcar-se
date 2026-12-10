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

/**
 * As 30 facetas do IPIP-NEO-120 (Johnson, 2014), seis por traço, usadas no teste completo. Nomes em português a
 * partir dos nomes do IPIP, sem termos que pareçam diagnóstico (Depression vira Tristeza). `baixo` e `alto`: textos
 * provisórios para as faixas mais baixa e mais alta; na média, o resultado mostra só o que a faceta mede.
 */
const BIG5_FACETAS = {
  N1: { nome: 'Ansiedade', sobre: 'preocupação, medo e tensão', baixo: 'Costuma manter a tranquilidade mesmo quando algo pode dar errado.', alto: 'Costuma se preocupar e imaginar o que pode dar errado.' },
  N2: { nome: 'Raiva', sobre: 'irritação e raiva', baixo: 'Demora a se irritar.', alto: 'Se irrita e se exalta com mais facilidade.' },
  N3: { nome: 'Tristeza', sobre: 'desânimo e insatisfação consigo', baixo: 'Costuma se sentir bem consigo e de bom ânimo.', alto: 'Com mais frequência sente desânimo e insatisfação consigo.' },
  N4: { nome: 'Constrangimento', sobre: 'desconforto em situações sociais e medo de ser julgado', baixo: 'Fica à vontade mesmo em situações sociais difíceis.', alto: 'Sente mais desconforto perto de quem não conhece ou ao chamar atenção.' },
  N5: { nome: 'Impulsividade', sobre: 'dificuldade de resistir a vontades e exageros', baixo: 'Resiste bem às tentações.', alto: 'Tem mais dificuldade de resistir às vontades e acaba exagerando.' },
  N6: { nome: 'Vulnerabilidade', sobre: 'como lida com pressão e momentos de crise', baixo: 'Mantém a calma sob pressão.', alto: 'Pressões e crises tendem a pesar mais e tirar o seu chão.' },
  E1: { nome: 'Cordialidade', sobre: 'facilidade de se aproximar e criar laços', baixo: 'Prefere manter certa distância até conhecer bem as pessoas.', alto: 'Faz amizades com facilidade e se sente à vontade com as pessoas.' },
  E2: { nome: 'Sociabilidade', sobre: 'gosto por estar em grupo e em lugares cheios', baixo: 'Prefere estar só ou em grupos pequenos.', alto: 'Gosta de festas, multidões e muita gente por perto.' },
  E3: { nome: 'Assertividade', sobre: 'tomar a frente e liderar', baixo: 'Prefere deixar que outras pessoas tomem a frente.', alto: 'Costuma tomar a frente e assumir a liderança.' },
  E4: { nome: 'Nível de atividade', sobre: 'ritmo e quantidade de coisas que você faz', baixo: 'Prefere um ritmo mais tranquilo.', alto: 'Vive num ritmo acelerado, sempre fazendo algo.' },
  E5: { nome: 'Busca de emoções', sobre: 'gosto por aventura e emoções fortes', baixo: 'Prefere segurança e tranquilidade a emoções fortes.', alto: 'Busca aventura, novidade e emoções fortes.' },
  E6: { nome: 'Alegria', sobre: 'frequência de emoções positivas', baixo: 'Demonstra alegria de forma mais contida.', alto: 'Sente e transmite alegria e entusiasmo com frequência.' },
  O1: { nome: 'Imaginação', sobre: 'fantasia e mundo interior', baixo: 'Prefere pensar no que é concreto e real.', alto: 'Tem uma imaginação rica e gosta de se perder em pensamentos.' },
  O2: { nome: 'Interesses artísticos', sobre: 'sensibilidade à arte e à beleza', baixo: 'Arte e poesia costumam ter menos espaço na sua vida.', alto: 'Valoriza a arte e enxerga beleza onde muita gente não vê.' },
  O3: { nome: 'Emotividade', sobre: 'contato com as próprias emoções', baixo: 'Presta menos atenção às próprias emoções.', alto: 'Sente as emoções com intensidade e as percebe bem.' },
  O4: { nome: 'Aventura', sobre: 'abertura a mudanças e a coisas novas', baixo: 'Prefere o que já conhece e a rotina.', alto: 'Prefere variedade, mudanças e experiências novas.' },
  O5: { nome: 'Intelecto', sobre: 'gosto por ideias, teorias e debates', baixo: 'Prefere o que é prático a discussões teóricas.', alto: 'Gosta de ideias, leituras desafiadoras e discussões filosóficas.' },
  O6: { nome: 'Valores', sobre: 'disposição para questionar tradições, autoridades e valores estabelecidos', baixo: 'Valoriza a tradição e regras claras.', alto: 'Tende a questionar tradições e regras estabelecidas.' },
  A1: { nome: 'Confiança', sobre: 'acreditar nas boas intenções dos outros', baixo: 'Desconfia mais e prefere ver para crer.', alto: 'Acredita nas boas intenções das pessoas.' },
  A2: { nome: 'Moralidade', sobre: 'franqueza e jogo limpo', baixo: 'Às vezes recorre a estratégias para levar vantagem.', alto: 'Prefere jogar limpo e não manipular ninguém.' },
  A3: { nome: 'Altruísmo', sobre: 'disposição para ajudar', baixo: 'Costuma dar prioridade às próprias coisas.', alto: 'Gosta de ajudar e reserva tempo para os outros.' },
  A4: { nome: 'Cooperação', sobre: 'evitar conflitos e brigas', baixo: 'Não foge de um confronto e pode revidar.', alto: 'Evita brigas e prefere resolver as coisas em paz.' },
  A5: { nome: 'Modéstia', sobre: 'como você se vê em relação aos outros', baixo: 'Tem uma opinião elevada sobre si e não esconde suas qualidades.', alto: 'Não gosta de se exibir nem de se colocar acima dos outros.' },
  A6: { nome: 'Compaixão', sobre: 'sensibilidade ao sofrimento dos outros', baixo: 'Tende a encarar as dificuldades dos outros de forma mais racional.', alto: 'Se comove com quem sofre ou passa por dificuldades.' },
  C1: { nome: 'Autoeficácia', sobre: 'confiança na própria capacidade de fazer as coisas', baixo: 'Às vezes duvida da própria capacidade de dar conta.', alto: 'Confia que consegue fazer bem o que se propõe.' },
  C2: { nome: 'Organização', sobre: 'ordem e arrumação', baixo: 'Convive bem com alguma bagunça.', alto: 'Gosta de tudo arrumado e no lugar.' },
  C3: { nome: 'Senso de dever', sobre: 'cumprir regras, promessas e compromissos', baixo: 'Encara regras e compromissos com mais flexibilidade.', alto: 'Cumpre promessas, fala a verdade e segue as regras.' },
  C4: { nome: 'Esforço por conquistas', sobre: 'empenho para alcançar objetivos', baixo: 'Faz o necessário, sem grandes ambições.', alto: 'Se esforça e costuma fazer mais do que esperam.' },
  C5: { nome: 'Autodisciplina', sobre: 'começar e terminar o que precisa ser feito', baixo: 'Costuma adiar e ter dificuldade para começar as tarefas.', alto: 'Começa as tarefas e leva os planos até o fim.' },
  C6: { nome: 'Prudência', sobre: 'pensar antes de agir', baixo: 'Tende a agir por impulso e decidir na hora.', alto: 'Costuma pensar bem antes de agir e decidir.' },
};

/**
 * Comparação por idade e sexo. Faixas de idade das normas (o teste é para quem tem 14 anos ou mais) e o grupo de
 * comparação de cada pessoa: sexo e faixa juntos; só a faixa ou só o sexo, se a pessoa preferiu não dizer o outro;
 * todas as pessoas, se não disse nenhum. A chave do grupo é a usada nos arquivos de normas: 'f|18-24', '18-24', 'f',
 * 'geral'.
 */
const BIG5_IDADES = [
  [14, 17],
  [18, 24],
  [25, 34],
  [35, 49],
  [50, 120],
];
const BIG5_SEXOS = { f: 'Feminino', m: 'Masculino' };
/** Faixa de idade ('18-24', '50+'); vazia fora das faixas (sem idade ou menos de 14 anos). */
function big5FaixaEtaria(idade) {
  const f = BIG5_IDADES.find(([de, ate]) => idade >= de && idade <= ate);
  return !f ? '' : f[1] >= 120 ? `${f[0]}+` : `${f[0]}-${f[1]}`;
}
/** Grupos de comparação, do mais parecido com a pessoa ao mais geral. */
function big5GrupoChaves(idade, sexo) {
  const fx = big5FaixaEtaria(idade),
    s = BIG5_SEXOS[sexo] ? sexo : '';
  const c = [];
  if (s && fx) c.push(`${s}|${fx}`);
  if (fx) c.push(fx);
  if (s) c.push(s);
  c.push('geral');
  return c;
}
/** Grupo de comparação em palavras: "mulheres de 18 a 24 anos", "pessoas de 50 anos ou mais", "todas as pessoas". */
function big5GrupoRotulo(chave) {
  if (!chave || chave === 'geral') return 'todas as pessoas';
  const [a, b] = chave.includes('|') ? chave.split('|') : BIG5_SEXOS[chave] ? [chave, ''] : ['', chave];
  const quem = a === 'f' ? 'mulheres' : a === 'm' ? 'homens' : 'pessoas';
  if (!b) return `${quem} de todas as idades`;
  return b.endsWith('+') ? `${quem} de ${b.slice(0, -1)} anos ou mais` : `${quem} de ${b.replace('-', ' a ')} anos`;
}
/**
 * Percentil de uma soma a partir da contagem da base: (pessoas com soma menor + metade das com soma igual) ÷ total ×
 * 100, arredondado e limitado de 1 a 99. `contagem[soma - min]` = quantas pessoas tiveram cada soma.
 */
function big5Percentil(contagem, soma, min) {
  const i = Math.min(contagem.length - 1, Math.max(0, soma - min));
  let n = 0,
    abaixo = 0;
  contagem.forEach((c, j) => {
    n += c;
    if (j < i) abaixo += c;
  });
  return Math.min(99, Math.max(1, Math.round(((abaixo + contagem[i] / 2) / n) * 100)));
}
