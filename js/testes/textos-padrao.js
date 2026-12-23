/**
 * Texto original das páginas dos testes (Testes, Metodologia, instruções e resultado), no Markdown dos artigos
 * (js/utils/markdown.js). O administrador muda estes textos no site, em Testes › Editar textos; o que ele salva fica
 * no banco e passa por cima daqui (js/testes/textos.js). "Restaurar texto original" volta a estes.
 *
 * Cada página tem campos simples (uma linha ou um parágrafo, sem formatação) e um `corpo`, com formatação.
 * O que está entre colchetes duplos ([[facetas]], por exemplo) é uma parte automática: o site põe ali a tabela, a
 * lista ou o número, sempre igual ao que o teste usa. As que cada página aceita estão em `partes`.
 */
const TXT_PADRAO = {
  testes: {
    nome: 'Página Testes',
    campos: {
      titulo: { rotulo: 'Título', texto: 'Testes' },
      lead: { rotulo: 'Apresentação', texto: 'Testes gratuitos de personalidade para se conhecer melhor e refletir sobre o seu jeito de ser.' },
      resumo_rapido: { rotulo: 'Resumo do teste rápido', texto: '50 frases, cerca de 5 minutos. Os cinco grandes traços de personalidade.' },
      resumo_completo: { rotulo: 'Resumo do teste completo', texto: '120 frases, cerca de 15 a 20 minutos. Os cinco traços e as 30 facetas.' },
      metodologia: {
        rotulo: 'Convite para a metodologia',
        texto: 'De onde vêm as frases e as bases de comparação, como o resultado é calculado, limitações e referências.',
      },
    },
    partes: {},
    corpo: `## Sobre os testes

O **Mapa da Personalidade** mede o **Big Five**, ou Cinco Grandes Fatores, o modelo de personalidade mais estudado na psicologia. Ele descreve cinco grandes traços: abertura à experiência, conscienciosidade, extroversão, amabilidade e neuroticismo. Cada pessoa fica em algum ponto de cada traço; não existe resultado certo ou errado, nem um "tipo" fixo. A versão completa também mostra as seis facetas de cada traço.

- **É para autoconhecimento e reflexão.** Não é uma avaliação psicológica, não dá diagnóstico e não substitui a conversa com um profissional.
- **É anônimo.** Você não precisa de conta, e suas respostas não saem do seu navegador.
- **Idade e sexo servem só para comparar** o seu resultado com o de pessoas parecidas com você. Você pode preferir não dizer.
- **Para quem tem 14 anos ou mais.**
- **As frases vêm de questionários científicos em domínio público**. A tradução para o português é do Arcar.se e ainda está em versão preliminar.
- **Os percentis são provisórios.** Por enquanto, seu resultado é comparado com respostas dadas em inglês, principalmente nos Estados Unidos. Ainda não há uma base brasileira.`,
  },

  instrucoes: {
    nome: 'Instruções',
    ajuda: 'O que aparece antes de começar, igual nos dois testes. O título é o nome do teste.',
    campos: {
      nota: { rotulo: 'Aviso abaixo da idade e do sexo', texto: 'Suas respostas ficam só neste navegador e somem quando você fecha a aba.' },
    },
    partes: { 'numero-de-frases': 'quantas frases o teste tem', duracao: 'quanto tempo leva' },
    corpo: `Você vai ler **[[numero-de-frases]] frases** sobre comportamentos do dia a dia. Para cada uma, marque o quanto ela descreve você. Leva [[duracao]].

- Pense em como você **geralmente é hoje**, não em como gostaria de ser.
- Compare-se com pessoas da sua idade.
- Não existe resposta certa. Responda com sinceridade e sem pensar demais em cada frase.`,
  },

  resultado: {
    nome: 'Resultado',
    ajuda: 'O que aparece em volta dos traços, igual nos dois testes. O conteúdo fica na caixa de aviso, no fim do resultado.',
    campos: {
      titulo: { rotulo: 'Título', texto: 'Seu resultado' },
      lead: { rotulo: 'Apresentação', texto: 'Cada barra mostra onde você ficou em relação a outras pessoas que fizeram o teste.' },
    },
    partes: {},
    corpo: `**Leia com carinho.** Este resultado é um retrato de como você se descreveu hoje. Personalidade muda ao longo da vida, e nenhum traço é melhor ou pior: cada um tem vantagens e desafios.

Os percentis são provisórios: a comparação usa respostas dadas em inglês, principalmente nos Estados Unidos. Isto não é uma avaliação psicológica.`,
  },

  metodologia: {
    nome: 'Metodologia',
    ajuda: 'O índice do começo da página é montado sozinho com os títulos do conteúdo.',
    campos: {
      titulo: { rotulo: 'Título', texto: 'Metodologia' },
      lead: {
        rotulo: 'Apresentação',
        texto: 'Como o Mapa da Personalidade foi montado: de onde vêm as frases, com quem o seu resultado é comparado, como ele é calculado e o que ele não diz.',
      },
    },
    partes: {
      facetas: 'lista das 30 facetas (numa linha só dela)',
      'tabela-grupos': 'tabela com as pessoas de cada grupo (numa linha só dela)',
      'tabela-confiabilidade': 'tabelas com o alfa de cada traço e faceta (numa linha só dela)',
      revisoes: 'lista das frases alteradas na revisão pt-BR-0.2 (numa linha só dela)',
      'versao-rapida': 'versão da tradução do teste rápido',
      'versao-completa': 'versão da tradução do teste completo',
      'respostas-rapida': 'respostas na base do teste rápido',
      'grupo-minimo': 'menor grupo usado na comparação',
    },
    corpo: `## O modelo Big Five

O Big Five, ou Cinco Grandes Fatores, descreve a personalidade em cinco traços amplos: **abertura à experiência**, **conscienciosidade**, **extroversão**, **amabilidade** e **neuroticismo**, a sigla OCEAN em inglês. É o modelo de personalidade mais estudado na psicologia. Cada traço é uma escala contínua: todo mundo fica em algum ponto dela, e não existe um "tipo" nem um resultado melhor.

A versão completa também mede as **30 facetas** do modelo, seis por traço, que mostram de que jeito cada traço aparece no dia a dia:

[[facetas]]

Os nomes das facetas em português são do Arcar.se, a partir dos nomes do IPIP. Alguns foram adaptados para não soarem como diagnóstico: *Depression* virou Tristeza, e *Liberalism*, que no IPIP quer dizer disposição para questionar tradições e autoridades, virou Valores.

## De onde vêm as frases

Todas as frases vêm do [International Personality Item Pool (IPIP)](https://ipip.ori.org/), um banco de itens de personalidade em domínio público criado por Lewis R. Goldberg e mantido pelo Oregon Research Institute. Como estão em domínio público, as frases podem ser usadas, traduzidas e adaptadas livremente, sem pedir licença.

- **Versão rápida:** os 50 marcadores Big Five de Goldberg (1992), dez frases por traço. [Frases e chave no IPIP](https://ipip.ori.org/new_ipip-50-item-scale.htm).
- **Versão completa:** o IPIP-NEO-120, de John A. Johnson (2014): 120 frases, quatro por faceta e 24 por traço. É uma versão curta do IPIP-NEO-300, que reproduz as facetas do NEO PI-R. [Chave de correção e questionário original](https://osf.io/ycvdk/) · [Facetas no IPIP](https://ipip.ori.org/30FacetNEO-PI-RItems.htm).

As frases aparecem na ordem dos questionários originais, em que os traços (e, na versão completa, as facetas) se alternam. Parte das frases é **invertida**: concordar com elas diminui o traço, o que ajuda a reduzir o efeito de quem tende a concordar com tudo.

**Escala de resposta:** cinco opções sobre o quanto a frase descreve a pessoa, como no original do IPIP (*Very Inaccurate* a *Very Accurate*): Não me descreve, Me descreve pouco, Em parte, Me descreve bem e Me descreve muito bem.

## Tradução

A tradução para o português do Brasil é do Arcar.se e ainda é **preliminar**: não passou por validação formal. Versões atuais: **[[versao-rapida]]** na rápida e **[[versao-completa]]** na completa.

- As frases ficam em primeira pessoa e no português do dia a dia, evitando palavras com gênero (por exemplo, "Estou sempre com algo para fazer" em vez de "Estou sempre ocupado").
- O sentido do original vem antes da tradução literal. Exemplo: *liberal*, nos Estados Unidos, é quem vota à esquerda; no Brasil a palavra quer dizer outra coisa, então virou "progressista".
- Frases iguais nas duas versões têm a mesma tradução.
- Cada mudança feita no site fica registrada, com a redação anterior, e a versão da tradução sobe a cada frase alterada. Assim dá para saber qual redação cada pessoa leu.

### Revisões da tradução

**pt-BR-0.2, dezembro de 2026.** Todas as frases das duas versões foram conferidas, uma a uma, contra o original em inglês. 25 foram reescritas para ficar mais perto do sentido original; as demais continuam como na versão pt-BR-0.1. Quatro das frases alteradas aparecem nas duas versões do teste e mudaram nas duas.

[[revisoes]]

Os próximos passos para validar a tradução são a retrotradução, em que outra pessoa traduz de volta para o inglês sem ver o original, a revisão por especialistas e a análise das respostas brasileiras.

## Como o resultado é calculado

1. **Pontos de cada frase:** a resposta, de 1 a 5. Nas frases invertidas, 6 menos a resposta.
2. **Soma de cada escala:** na versão rápida, cada traço soma 10 frases, de 10 a 50 pontos. Na completa, cada traço soma 24 frases, de 24 a 120, e cada faceta soma 4, de 4 a 20.
3. **Percentil:** a porcentagem de pessoas do grupo de comparação com soma menor que a sua, contando metade das que tiveram a mesma soma. Fica entre 1 e 99. Percentil 70 quer dizer que você pontuou mais alto que 70% do grupo.
4. **Faixa:** abaixo de 30, mais baixo; de 30 a 70, na média; acima de 70, mais alto. Os textos de cada faixa ainda são provisórios.

Pontuar pela soma e comparar por percentil segue a orientação do próprio IPIP para escalas de domínio público.

## Bases de comparação

Ainda não existe uma base brasileira. Por enquanto, as comparações usam bases públicas, com respostas dadas em inglês pela internet, principalmente nos Estados Unidos. Por isso os percentis são **provisórios**.

### Versão rápida · comparação geral

[Open-Source Psychometrics Project](https://openpsychometrics.org/_rawdata/), arquivo IPIP-FFM-data-8Nov2018: respostas de 2016 a 2018 ao mesmo questionário de 50 frases, aplicado no [site do projeto](https://openpsychometrics.org/tests/IPIP-BFFM/).

**[[respostas-rapida]]** respostas válidas de 1.015.341. Ficaram só: um registro por endereço de internet, as 50 frases respondidas, pelo menos 75 segundos nas perguntas e no máximo 14 respostas iguais seguidas.

### Versão rápida · por idade e sexo

A base acima não tem idade nem sexo. Para isso, o teste usa a base BIG5 do mesmo [Open-Source Psychometrics Project](https://openpsychometrics.org/_rawdata/), por volta de 2012, com as mesmas 50 frases.

**19.357** respostas válidas de 19.719. As médias dos traços nas duas bases são quase iguais. Ficaram só: de 14 a 99 anos, as 50 frases respondidas e no máximo 14 respostas iguais seguidas. Quem marcou "outro" no sexo entra só nos grupos por idade.

### Versão completa

Dados públicos de Johnson (2014), arquivo IPIP120.dat, no [Open Science Framework](https://osf.io/wxvth/): respostas ao próprio IPIP-NEO-120, com idade e sexo.

**403.951** respostas válidas de 619.150. Ficaram só: as 120 frases respondidas (saíram 208.774), 14 anos ou mais (saíram 6.146) e no máximo 10 respostas iguais seguidas (saíram 279).

As contagens e os filtros são refeitos por scripts que ficam no código do site, a partir dos arquivos originais, para qualquer pessoa conferir.

## Comparação por idade e sexo

Antes de começar, o teste pergunta a idade e o sexo, os dois com a opção "Prefiro não dizer". O resultado é comparado com o grupo mais parecido com a pessoa:

1. mesmo sexo e mesma faixa de idade;
2. se o sexo não foi informado, só a mesma faixa de idade;
3. se a idade não foi informada, só o mesmo sexo;
4. se nenhum dos dois foi informado, todas as pessoas.

Faixas de idade: 14 a 17, 18 a 24, 25 a 34, 35 a 49 e 50 anos ou mais. Um grupo com menos de [[grupo-minimo]] pessoas não é usado, e a comparação passa para o grupo seguinte da lista. As bases só registram sexo masculino e feminino.

Quantas pessoas há em cada grupo:

[[tabela-grupos]]

## Qualidade das medidas

O alfa de Cronbach mostra o quanto as frases de uma escala medem a mesma coisa. Vai de 0 a 1, e acima de 0,70 costuma ser considerado bom para escalas curtas. Valores calculados nas bases de comparação, com as frases em inglês:

[[tabela-confiabilidade]]

Os valores da versão completa batem com os publicados por Johnson (2014). A confiabilidade da tradução só vai ser conhecida quando houver respostas brasileiras suficientes.

## Privacidade

- Não é preciso ter conta.
- As respostas, a idade e o sexo ficam só no navegador, nesta aba, e somem quando ela é fechada. Nada é enviado ao servidor.
- A pontuação é calculada no próprio navegador.

## Limitações

- **Não é uma avaliação psicológica.** O resultado serve para autoconhecimento e reflexão, não dá diagnóstico e não substitui a conversa com um profissional.
- **É um autorretrato:** mostra como a pessoa se descreveu naquele dia. Humor, momento de vida e vontade de parecer de um jeito influenciam.
- **Os percentis são provisórios:** a comparação é com pessoas que responderam em inglês, e diferenças de cultura e de tradução podem mudar a posição de alguém.
- **A tradução ainda não foi validada.**
- **Os textos de cada faixa são provisórios.**
- **É para quem tem 14 anos ou mais.**

## Referências e links

- Goldberg, L. R. (1992). The development of markers for the Big-Five factor structure. *Psychological Assessment, 4*(1), 26–42. [doi:10.1037/1040-3590.4.1.26](https://doi.org/10.1037/1040-3590.4.1.26)
- Goldberg, L. R., Johnson, J. A., Eber, H. W., Hogan, R., Ashton, M. C., Cloninger, C. R., & Gough, H. G. (2006). The International Personality Item Pool and the future of public-domain personality measures. *Journal of Research in Personality, 40*, 84–96. [doi:10.1016/j.jrp.2005.08.007](https://doi.org/10.1016/j.jrp.2005.08.007)
- Johnson, J. A. (2014). Measuring thirty facets of the Five Factor Model with a 120-item public domain inventory: Development of the IPIP-NEO-120. *Journal of Research in Personality, 51*, 78–89. [doi:10.1016/j.jrp.2014.05.003](https://doi.org/10.1016/j.jrp.2014.05.003)
- Kajonius, P. J., & Johnson, J. A. (2019). Assessing the structure of the Five Factor Model of Personality (IPIP-NEO-120) in the public domain. *Europe's Journal of Psychology, 15*(2), 260–275. [doi:10.5964/ejop.v15i2.1671](https://doi.org/10.5964/ejop.v15i2.1671)

Links:

- [International Personality Item Pool](https://ipip.ori.org/): banco de itens, chaves e orientações de uso.
- [Projeto do IPIP-NEO no Open Science Framework](https://osf.io/tbmh5/): chave de correção e dados de Johnson.
- [Open-Source Psychometrics Project](https://openpsychometrics.org/_rawdata/): dados públicos usados na versão rápida.`,
  },
};
