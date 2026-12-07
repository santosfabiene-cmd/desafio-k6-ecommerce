import http from 'k6/http';
import { check, fail } from 'k6';
import { randomBytes } from 'k6/crypto';
import { scenario } from 'k6/execution';
import { adminEmail, adminPassword, baseUrl } from './config.js';
import { alvos, jsonValido, medir } from './metricas.js';
import { buscaDaIteracao } from './catalogo.js';

function params(nome, token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return { headers, tags: { name: nome }, timeout: '10s' };
}

export function preparar() {
  const login = http.post(
    `${baseUrl}/auth/login`,
    JSON.stringify({ email: adminEmail, password: adminPassword }),
    params('POST /auth/login'),
  );
  const valido = check(login, {
    'login retorna 200 e JWT': (resposta) =>
      resposta.status === 200 && jsonValido(resposta, ({ token }) => typeof token === 'string' && token.length > 0),
  });
  if (!valido) fail(`Login do setup falhou (HTTP ${login.status}). Confira a API e as credenciais.`);
  const prefixo = Array.from(new Uint8Array(randomBytes(12)), (byte) =>
    byte.toString(16).padStart(2, '0')).join('');
  return { token: login.json('token'), emailAdministrador: adminEmail.toLowerCase(), prefixo };
}

export function cadastrar(prefixo) {
  const email = `k6-${prefixo}-${scenario.iterationInTest}@example.test`;
  const resposta = http.post(`${baseUrl}/auth/register`, JSON.stringify({
    name: 'Usuário de performance k6',
    email,
    password: 'k6-lab-2026',
  }), params(alvos.cadastro));
  medir('cadastro', resposta, 201, ({ user }) => user?.email === email && Number.isInteger(user.id));
}

export function consultarPerfil(token, email) {
  const resposta = http.get(`${baseUrl}/auth/me`, params(alvos.perfil, token));
  medir('perfil', resposta, 200, ({ user }) => user?.email === email);
}

export function consultarCatalogoEPedidos(token) {
  const [busca, pedidos] = http.batch([
    ['GET', `${baseUrl}/search/products?${buscaDaIteracao()}`, null, params(alvos.busca)],
    ['GET', `${baseUrl}/orders`, null, params(alvos.pedidos, token)],
  ]);
  medir('busca', busca, 200, ({ items, page }) => Array.isArray(items) && page === 1);
  medir('pedidos', pedidos, 200, ({ items }) => Array.isArray(items));
}
