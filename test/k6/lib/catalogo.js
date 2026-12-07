import { SharedArray } from 'k6/data';
import { scenario } from 'k6/execution';

const buscas = new SharedArray('buscas do catálogo', () => JSON.parse(open('../data/buscas.json')));

export function buscaDaIteracao() {
  const massa = buscas[scenario.iterationInTest % buscas.length];
  return Object.entries(massa)
    .map(([chave, valor]) => `${encodeURIComponent(chave)}=${encodeURIComponent(valor)}`)
    .join('&');
}
