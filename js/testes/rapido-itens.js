/**
 * Teste rápido: os 50 marcadores Big Five do IPIP (Goldberg, 1992), em domínio público (https://ipip.ori.org/).
 * Tradução para o português do Brasil feita para o Arcar.se (versão preliminar, ainda não validada).
 *
 * Cada item: t = traço (O, C, E, A, N), k = chave (+1 conta a favor do traço, -1 conta contra),
 * id = código do item na base da Open-Source Psychometrics (usada para os percentis provisórios);
 * en = frase original em inglês (mostrada só no modo de análise do administrador).
 * A ordem é a do questionário original: os traços se alternam (E, A, C, N, O, E, A…).
 * No original o quinto fator é "Estabilidade emocional"; aqui as chaves estão invertidas para medir Neuroticismo.
 */
const TESTE_RAPIDO_VERSAO = 'pt-BR-0.1';

const TESTE_RAPIDO_ITENS = [
  { id: 'EXT1', t: 'E', k: 1, txt: 'Sou quem anima a festa.', en: 'I am the life of the party.' },
  { id: 'AGR1', t: 'A', k: -1, txt: 'Me preocupo pouco com os outros.', en: 'I feel little concern for others.' },
  { id: 'CSN1', t: 'C', k: 1, txt: 'Sempre me preparo com antecedência.', en: 'I am always prepared.' },
  { id: 'EST1', t: 'N', k: 1, txt: 'Me estresso com facilidade.', en: 'I get stressed out easily.' },
  { id: 'OPN1', t: 'O', k: 1, txt: 'Tenho um vocabulário rico.', en: 'I have a rich vocabulary.' },

  { id: 'EXT2', t: 'E', k: -1, txt: 'Não falo muito.', en: 'I don\'t talk a lot.' },
  { id: 'AGR2', t: 'A', k: 1, txt: 'Me interesso pelas pessoas.', en: 'I am interested in people.' },
  { id: 'CSN2', t: 'C', k: -1, txt: 'Deixo minhas coisas espalhadas.', en: 'I leave my belongings around.' },
  { id: 'EST2', t: 'N', k: -1, txt: 'Na maior parte do tempo, me sinto em paz.', en: 'I am relaxed most of the time.' },
  { id: 'OPN2', t: 'O', k: -1, txt: 'Tenho dificuldade para entender ideias abstratas (como teorias e conceitos).', en: 'I have difficulty understanding abstract ideas.' },

  { id: 'EXT3', t: 'E', k: 1, txt: 'Me sinto à vontade perto das pessoas.', en: 'I feel comfortable around people.' },
  { id: 'AGR3', t: 'A', k: -1, txt: 'Ofendo as pessoas.', en: 'I insult people.' },
  { id: 'CSN3', t: 'C', k: 1, txt: 'Presto atenção aos detalhes.', en: 'I pay attention to details.' },
  { id: 'EST3', t: 'N', k: 1, txt: 'Me preocupo com as coisas.', en: 'I worry about things.' },
  { id: 'OPN3', t: 'O', k: 1, txt: 'Tenho uma imaginação fértil.', en: 'I have a vivid imagination.' },

  { id: 'EXT4', t: 'E', k: -1, txt: 'Prefiro ficar em segundo plano.', en: 'I keep in the background.' },
  { id: 'AGR4', t: 'A', k: 1, txt: 'Sinto empatia pelo que os outros sentem.', en: 'I sympathize with others\' feelings.' },
  { id: 'CSN4', t: 'C', k: -1, txt: 'Acabo bagunçando o que faço.', en: 'I make a mess of things.' },
  { id: 'EST4', t: 'N', k: -1, txt: 'Raramente me sinto pra baixo.', en: 'I seldom feel blue.' },
  { id: 'OPN4', t: 'O', k: -1, txt: 'Não me interesso por ideias abstratas (como teorias e conceitos).', en: 'I am not interested in abstract ideas.' },

  { id: 'EXT5', t: 'E', k: 1, txt: 'Costumo puxar conversa.', en: 'I start conversations.' },
  { id: 'AGR5', t: 'A', k: -1, txt: 'Não me interesso pelos problemas dos outros.', en: 'I am not interested in other people\'s problems.' },
  { id: 'CSN5', t: 'C', k: 1, txt: 'Faço minhas tarefas logo, sem enrolar.', en: 'I get chores done right away.' },
  { id: 'EST5', t: 'N', k: 1, txt: 'Me abalo com facilidade.', en: 'I am easily disturbed.' },
  { id: 'OPN5', t: 'O', k: 1, txt: 'Tenho ótimas ideias.', en: 'I have excellent ideas.' },

  { id: 'EXT6', t: 'E', k: -1, txt: 'Tenho pouco a dizer.', en: 'I have little to say.' },
  { id: 'AGR6', t: 'A', k: 1, txt: 'Tenho um coração mole.', en: 'I have a soft heart.' },
  { id: 'CSN6', t: 'C', k: -1, txt: 'Muitas vezes esqueço de guardar as coisas no lugar.', en: 'I often forget to put things back in their proper place.' },
  { id: 'EST6', t: 'N', k: 1, txt: 'Me chateio com facilidade.', en: 'I get upset easily.' },
  { id: 'OPN6', t: 'O', k: -1, txt: 'Minha imaginação não é muito boa.', en: 'I do not have a good imagination.' },

  { id: 'EXT7', t: 'E', k: 1, txt: 'Converso com muitas pessoas diferentes nas festas.', en: 'I talk to a lot of different people at parties.' },
  { id: 'AGR7', t: 'A', k: -1, txt: 'No fundo, não tenho muito interesse pelos outros.', en: 'I am not really interested in others.' },
  { id: 'CSN7', t: 'C', k: 1, txt: 'Gosto de organização.', en: 'I like order.' },
  { id: 'EST7', t: 'N', k: 1, txt: 'Mudo muito de humor.', en: 'I change my mood a lot.' },
  { id: 'OPN7', t: 'O', k: 1, txt: 'Entendo as coisas rápido.', en: 'I am quick to understand things.' },

  { id: 'EXT8', t: 'E', k: -1, txt: 'Não gosto de chamar atenção.', en: 'I don\'t like to draw attention to myself.' },
  { id: 'AGR8', t: 'A', k: 1, txt: 'Reservo tempo para os outros.', en: 'I take time out for others.' },
  { id: 'CSN8', t: 'C', k: -1, txt: 'Fujo das minhas obrigações.', en: 'I shirk my duties.' },
  { id: 'EST8', t: 'N', k: 1, txt: 'Meu humor oscila com frequência.', en: 'I have frequent mood swings.' },
  { id: 'OPN8', t: 'O', k: 1, txt: 'Uso palavras difíceis.', en: 'I use difficult words.' },

  { id: 'EXT9', t: 'E', k: 1, txt: 'Não me importo de ser o centro das atenções.', en: 'I don\'t mind being the center of attention.' },
  { id: 'AGR9', t: 'A', k: 1, txt: 'Sinto as emoções dos outros.', en: 'I feel others\' emotions.' },
  { id: 'CSN9', t: 'C', k: 1, txt: 'Sigo uma rotina planejada.', en: 'I follow a schedule.' },
  { id: 'EST9', t: 'N', k: 1, txt: 'Me irrito com facilidade.', en: 'I get irritated easily.' },
  { id: 'OPN9', t: 'O', k: 1, txt: 'Passo tempo refletindo sobre as coisas.', en: 'I spend time reflecting on things.' },

  { id: 'EXT10', t: 'E', k: -1, txt: 'Fico em silêncio perto de desconhecidos.', en: 'I am quiet around strangers.' },
  { id: 'AGR10', t: 'A', k: 1, txt: 'Deixo as pessoas à vontade.', en: 'I make people feel at ease.' },
  { id: 'CSN10', t: 'C', k: 1, txt: 'Sou exigente com o que faço.', en: 'I am exacting in my work.' },
  { id: 'EST10', t: 'N', k: 1, txt: 'Muitas vezes me sinto pra baixo.', en: 'I often feel blue.' },
  { id: 'OPN10', t: 'O', k: 1, txt: 'Tenho a cabeça cheia de ideias.', en: 'I am full of ideas.' },
];
