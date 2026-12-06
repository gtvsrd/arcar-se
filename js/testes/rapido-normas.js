/**
 * Percentis provisórios do teste rápido. Arquivo GERADO por scripts/normas/rapido.mjs: não edite à mão.
 * Base: Open-Source Psychometrics Project, IPIP-FFM-data-8Nov2018 (respostas em inglês, 2016–2018).
 * 601.246 respostas válidas de 1.015.341 (filtros no script). Norma geral, sem idade nem sexo.
 * percentis[traço][soma - 10] = percentil da soma (10 a 50) dos 10 itens do traço.
 */
const TESTE_RAPIDO_NORMAS = {
  fonte: 'Open-Source Psychometrics Project (IPIP-FFM-data-8Nov2018)',
  n: 601246,
  // média e desvio-padrão por item (escala de 1 a 5), só para referência
  resumo: {"O":{"media":3.94,"dp":0.62},"C":{"media":3.34,"dp":0.74},"E":{"media":2.91,"dp":0.91},"A":{"media":3.76,"dp":0.74},"N":{"media":3.08,"dp":0.86}},
  percentis: {
    O: [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,2,2,3,4,6,8,10,12,16,19,23,28,33,39,44,51,57,63,69,75,80,85,89,93,96,99],
    C: [1,1,1,1,1,1,1,1,2,3,4,5,7,8,11,14,17,20,24,28,33,38,43,48,53,58,62,67,72,76,80,83,87,89,92,94,96,97,98,99,99],
    E: [1,1,2,3,4,6,8,10,12,15,18,21,24,28,31,35,39,43,46,50,54,58,62,65,69,72,75,78,81,84,86,89,91,93,94,96,97,98,99,99,99],
    A: [1,1,1,1,1,1,1,1,1,2,2,3,3,4,5,6,8,9,11,13,15,18,21,24,28,32,37,42,47,53,58,64,70,75,80,84,88,92,95,97,99],
    N: [1,1,1,2,3,4,5,6,8,10,12,14,17,20,23,26,30,34,38,42,46,50,54,58,62,66,70,74,78,81,84,87,90,92,94,95,97,98,99,99,99],
  },
};
