import { check } from 'k6';
import { Rate, Trend } from 'k6/metrics';

export const alvos = {
  cadastro: 'POST /auth/register',
  perfil: 'GET /auth/me',
  busca: 'GET /search/products',
  pedidos: 'GET /orders',
};

const metricas = Object.fromEntries(Object.keys(alvos).map((id) => [id, {
  duracao: new Trend(`${id}_duracao`, true),
  erros: new Rate(`${id}_erros_5xx`),
  invalidas: new Rate(`${id}_status_inesperado`),
}]));

export function jsonValido(resposta, validar) {
  try {
    return validar(resposta.json());
  } catch (_) {
    return false;
  }
}

export function medir(id, resposta, esperado, validar) {
  const servidor = resposta.status >= 500 && resposta.status <= 599;
  const sucesso = resposta.status === esperado;
  const tags = { endpoint: alvos[id] };
  const metrica = metricas[id];

  if (sucesso || servidor) {
    metrica.duracao.add(resposta.timings.duration, tags);
    metrica.erros.add(servidor, tags);
  }
  metrica.invalidas.add(!sucesso && !servidor, tags);
  check(resposta, {
    [`${alvos[id]} responde ${esperado}`]: () => sucesso,
    [`${alvos[id]} retorna JSON válido no sucesso`]: () => !sucesso || jsonValido(resposta, validar),
  }, tags);
}

export const thresholds = {
  dropped_iterations: ['count==0'],
  'checks{check:POST /auth/register retorna JSON válido no sucesso}': ['rate==1'],
  'checks{check:GET /auth/me retorna JSON válido no sucesso}': ['rate==1'],
  'checks{check:GET /search/products retorna JSON válido no sucesso}': ['rate==1'],
  'checks{check:GET /orders retorna JSON válido no sucesso}': ['rate==1'],
};
for (const id of Object.keys(alvos)) {
  thresholds[`${id}_duracao`] = ['avg<=400'];
  thresholds[`${id}_erros_5xx`] = ['rate<=0.01'];
  thresholds[`${id}_status_inesperado`] = ['rate==0'];
}
