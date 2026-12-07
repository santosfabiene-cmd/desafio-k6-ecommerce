import { sleep } from 'k6';
import { preparar, cadastrar, consultarPerfil, consultarCatalogoEPedidos } from './lib/api.js';
import { smoke, thinkTime } from './lib/config.js';
import { thresholds } from './lib/metricas.js';

export const options = {
  scenarios: {
    fechado: {
      executor: 'ramping-vus',
      exec: 'usuariosVirtuais',
      startVUs: 0,
      stages: [
        { duration: smoke ? '2s' : '5s', target: 2 },
        { duration: smoke ? '5s' : '10s', target: 2 },
        { duration: smoke ? '2s' : '5s', target: 0 },
      ],
      gracefulRampDown: '5s',
      gracefulStop: '5s',
    },
    aberto: {
      executor: 'ramping-arrival-rate',
      exec: 'taxaDeChegada',
      startTime: smoke ? '15s' : '26s',
      startRate: 2,
      timeUnit: '1s',
      preAllocatedVUs: smoke ? 4 : 120,
      stages: [
        { duration: smoke ? '2s' : '10s', target: smoke ? 3 : 45 },
        { duration: smoke ? '5s' : '25s', target: smoke ? 3 : 45 },
        { duration: smoke ? '2s' : '10s', target: 0 },
      ],
      gracefulStop: '12s',
    },
  },
  thresholds,
};

export function setup() {
  return preparar();
}

export function usuariosVirtuais({ token, emailAdministrador, prefixo }) {
  cadastrar(prefixo);
  sleep(thinkTime);
  consultarPerfil(token, emailAdministrador);
}

export function taxaDeChegada({ token }) {
  consultarCatalogoEPedidos(token);
}
