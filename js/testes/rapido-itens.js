/**
 * Teste rápido: os 50 marcadores Big Five do IPIP (Goldberg, 1992), em domínio público (https://ipip.ori.org/).
 * Tradução para o português do Brasil feita para o Arcar.se (versão preliminar, ainda não validada).
 *
 * Cada item: t = traço (O, C, E, A, N), k = chave (+1 conta a favor do traço, -1 conta contra),
 * id = código do item na base da Open-Source Psychometrics (usada para os percentis provisórios).
 * A ordem é a do questionário original: os traços se alternam (E, A, C, N, O, E, A…).
 * No original o quinto fator é "Estabilidade emocional"; aqui as chaves estão invertidas para medir Neuroticismo.
 */
const TESTE_RAPIDO_VERSAO = 'pt-BR-0.1';

const TESTE_RAPIDO_ITENS = [
  { id: 'EXT1', t: 'E', k: 1, txt: 'Sou quem anima a festa.' },
  { id: 'AGR1', t: 'A', k: -1, txt: 'Me preocupo pouco com os outros.' },
  { id: 'CSN1', t: 'C', k: 1, txt: 'Sempre me preparo com antecedência.' },
  { id: 'EST1', t: 'N', k: 1, txt: 'Me estresso com facilidade.' },
  { id: 'OPN1', t: 'O', k: 1, txt: 'Tenho um vocabulário rico.' },

  { id: 'EXT2', t: 'E', k: -1, txt: 'Não falo muito.' },
  { id: 'AGR2', t: 'A', k: 1, txt: 'Me interesso pelas pessoas.' },
  { id: 'CSN2', t: 'C', k: -1, txt: 'Deixo minhas coisas espalhadas.' },
  { id: 'EST2', t: 'N', k: -1, txt: 'Na maior parte do tempo, me sinto em paz.' },
  { id: 'OPN2', t: 'O', k: -1, txt: 'Tenho dificuldade para entender ideias abstratas (como teorias e conceitos).' },

  { id: 'EXT3', t: 'E', k: 1, txt: 'Me sinto à vontade perto das pessoas.' },
  { id: 'AGR3', t: 'A', k: -1, txt: 'Ofendo as pessoas.' },
  { id: 'CSN3', t: 'C', k: 1, txt: 'Presto atenção aos detalhes.' },
  { id: 'EST3', t: 'N', k: 1, txt: 'Me preocupo com as coisas.' },
  { id: 'OPN3', t: 'O', k: 1, txt: 'Tenho uma imaginação fértil.' },

  { id: 'EXT4', t: 'E', k: -1, txt: 'Prefiro ficar em segundo plano.' },
  { id: 'AGR4', t: 'A', k: 1, txt: 'Sinto empatia pelo que os outros sentem.' },
  { id: 'CSN4', t: 'C', k: -1, txt: 'Acabo bagunçando o que faço.' },
  { id: 'EST4', t: 'N', k: -1, txt: 'Raramente me sinto pra baixo.' },
  { id: 'OPN4', t: 'O', k: -1, txt: 'Não me interesso por ideias abstratas (como teorias e conceitos).' },

  { id: 'EXT5', t: 'E', k: 1, txt: 'Costumo puxar conversa.' },
  { id: 'AGR5', t: 'A', k: -1, txt: 'Não me interesso pelos problemas dos outros.' },
  { id: 'CSN5', t: 'C', k: 1, txt: 'Faço minhas tarefas logo, sem enrolar.' },
  { id: 'EST5', t: 'N', k: 1, txt: 'Me abalo com facilidade.' },
  { id: 'OPN5', t: 'O', k: 1, txt: 'Tenho ótimas ideias.' },

  { id: 'EXT6', t: 'E', k: -1, txt: 'Tenho pouco a dizer.' },
  { id: 'AGR6', t: 'A', k: 1, txt: 'Tenho um coração mole.' },
  { id: 'CSN6', t: 'C', k: -1, txt: 'Muitas vezes esqueço de guardar as coisas no lugar.' },
  { id: 'EST6', t: 'N', k: 1, txt: 'Me chateio com facilidade.' },
  { id: 'OPN6', t: 'O', k: -1, txt: 'Minha imaginação não é muito boa.' },

  { id: 'EXT7', t: 'E', k: 1, txt: 'Converso com muitas pessoas diferentes nas festas.' },
  { id: 'AGR7', t: 'A', k: -1, txt: 'No fundo, não tenho muito interesse pelos outros.' },
  { id: 'CSN7', t: 'C', k: 1, txt: 'Gosto de organização.' },
  { id: 'EST7', t: 'N', k: 1, txt: 'Mudo muito de humor.' },
  { id: 'OPN7', t: 'O', k: 1, txt: 'Entendo as coisas rápido.' },

  { id: 'EXT8', t: 'E', k: -1, txt: 'Não gosto de chamar atenção.' },
  { id: 'AGR8', t: 'A', k: 1, txt: 'Reservo tempo para os outros.' },
  { id: 'CSN8', t: 'C', k: -1, txt: 'Fujo das minhas obrigações.' },
  { id: 'EST8', t: 'N', k: 1, txt: 'Meu humor oscila com frequência.' },
  { id: 'OPN8', t: 'O', k: 1, txt: 'Uso palavras difíceis.' },

  { id: 'EXT9', t: 'E', k: 1, txt: 'Não me importo de ser o centro das atenções.' },
  { id: 'AGR9', t: 'A', k: 1, txt: 'Sinto as emoções dos outros.' },
  { id: 'CSN9', t: 'C', k: 1, txt: 'Sigo uma rotina planejada.' },
  { id: 'EST9', t: 'N', k: 1, txt: 'Me irrito com facilidade.' },
  { id: 'OPN9', t: 'O', k: 1, txt: 'Passo tempo refletindo sobre as coisas.' },

  { id: 'EXT10', t: 'E', k: -1, txt: 'Fico em silêncio perto de desconhecidos.' },
  { id: 'AGR10', t: 'A', k: 1, txt: 'Deixo as pessoas à vontade.' },
  { id: 'CSN10', t: 'C', k: 1, txt: 'Sou exigente com o que faço.' },
  { id: 'EST10', t: 'N', k: 1, txt: 'Muitas vezes me sinto pra baixo.' },
  { id: 'OPN10', t: 'O', k: 1, txt: 'Tenho a cabeça cheia de ideias.' },
];
