# Testes de performance com k6 · eCommerce Performance Lab

**Autora:** Fabiene Santos  
**Disciplina:** Testes de Performance · Pós-Graduação em Automação de Testes

O teste executa dois cenários em sequência contra uma instância local da API de eCommerce fornecida na disciplina. Primeiro, usuários virtuais cadastram contas e consultam um perfil autenticado. Depois, o k6 controla a taxa de chegada de buscas de produtos e consultas de pedidos.

## Como executar no Windows, Linux ou macOS

Instale Git, Node.js 18 ou superior com npm e [Grafana k6](https://grafana.com/docs/k6/latest/set-up/install-k6/). O teste foi validado com k6 1.8.0. A API usa armazenamento em memória e restaura os dados ao reiniciar.

**Terminal 1 · API local.** Execute na pasta que conterá o clone da API.

```sh
git clone https://github.com/tiagotaq/ecommerce_performance_lab_api.git
cd ecommerce_performance_lab_api
git checkout 2aa7a155eaf4d2de665940fcfa5a9d8cfc5e3119
npm ci
npm start
```

Mantenha esse terminal aberto. [http://127.0.0.1:3000/status](http://127.0.0.1:3000/status) deve retornar HTTP 200 e `"status":"ok"`. Use a instância local exclusivamente durante a medição. No PowerShell, se a política de execução bloquear `npm.ps1`, use `npm.cmd ci` e `npm.cmd start`.

**Terminal 2 · teste.** Entre na raiz deste projeto. Faça primeiro a validação de baixa carga.

```sh
k6 run -e PROFILE=smoke test/k6/main.js
```

Depois, exporte o dashboard no perfil de carga padrão. **PowerShell:**

```powershell
New-Item -ItemType Directory -Force resultados | Out-Null
$env:K6_WEB_DASHBOARD = 'true'
$env:K6_WEB_DASHBOARD_PERIOD = '2s'
$env:K6_WEB_DASHBOARD_PORT = '-1'
$env:K6_WEB_DASHBOARD_EXPORT = 'resultados/dashboard-k6.html'
k6 run --out json=resultados/amostras.json test/k6/main.js
```

**Bash / Git Bash:**

```sh
mkdir -p resultados
K6_WEB_DASHBOARD=true K6_WEB_DASHBOARD_PERIOD=2s K6_WEB_DASHBOARD_PORT=-1 \
K6_WEB_DASHBOARD_EXPORT=resultados/dashboard-k6.html \
k6 run --out json=resultados/amostras.json test/k6/main.js
```

Abra `resultados/dashboard-k6.html` no navegador depois que o teste terminar. Violação de threshold produz código de saída 99 e o dashboard ainda é exportado. Consulte o [documento de evidências](evidencias/BONUS.md) para comparar os resultados por rota.

## Onde cada conceito foi aplicado

| Conceito | Código e aplicação |
| --- | --- |
| Ramp-up e ramp-down | [main.js](test/k6/main.js), `options.scenarios`. No cenário fechado, sobe de 0 a 2 VUs em 5 s, mantém 2 por 10 s e reduz a 0 em 5 s. No aberto, sobe de 2 a 45 iterações/s em 10 s, mantém 45 por 25 s e reduz a 0 em 10 s. |
| Think time | [main.js](test/k6/main.js), `usuariosVirtuais()`. O `sleep(thinkTime)` ocorre entre o cadastro e a consulta do perfil. |
| Checks | [metricas.js](test/k6/lib/metricas.js), `medir()`, verifica o status e valida o JSON nas respostas de sucesso. [api.js](test/k6/lib/api.js), `preparar()`, exige login 200 com token. |
| Thresholds | [metricas.js](test/k6/lib/metricas.js), `thresholds`. Aplica média de até 400 ms e taxa de HTTP 5xx de até 1% a cada rota de carga. Exige zero status inesperados, JSON válido em todas as respostas de sucesso e zero iterações descartadas. |
| Dados únicos | [api.js](test/k6/lib/api.js), `preparar()` e `cadastrar()`. O e-mail combina um prefixo aleatório de 96 bits por execução com o índice único da iteração no cenário fechado. |
| Reaproveitamento de outra request | [api.js](test/k6/lib/api.js), `preparar()` extrai o JWT de `POST /auth/login`. `params()` envia o token como Bearer em `GET /auth/me` e `GET /orders`. |
| Variáveis de ambiente | [config.js](test/k6/lib/config.js) lê `__ENV`. As opções e os padrões estão abaixo. |
| SharedArray / Data Driven | [catalogo.js](test/k6/lib/catalogo.js) carrega [buscas.json](test/k6/data/buscas.json) no init com `SharedArray`. O índice da iteração alterna as linhas e os campos são codificados na query string. |
| Setup | [main.js](test/k6/main.js), `setup()`. Faz login uma vez, gera o prefixo dos cadastros e retorna os dados usados pelos cenários. Falha de autenticação interrompe o teste com mensagem explícita. |
| Métricas customizadas | [metricas.js](test/k6/lib/metricas.js) define `Trend` para duração e `Rate` para HTTP 5xx e status inesperados por rota. |
| Modelo fechado | [main.js](test/k6/main.js), cenário `fechado`, usa `ramping-vus`. Cada VU só inicia outra iteração após completar a atual. |
| Modelo aberto | [main.js](test/k6/main.js), cenário `aberto`, usa `ramping-arrival-rate`, inicia aos 26 s e aloca 120 VUs. Uma iteração dispara duas requisições em paralelo, então 45 iterações/s programam cerca de 90 requisições/s no patamar. |
| Modularização | [main.js](test/k6/main.js) orquestra os cenários. `lib/` contém configuração, cliente da API, massa de busca e métricas. `data/` contém o JSON externo. |

## Configuração

Passe parâmetros do teste com `k6 run -e NOME=valor test/k6/main.js`.

| Variável | Padrão | Uso |
| --- | --- | --- |
| `BASE_URL` | `http://127.0.0.1:3000` | Endereço da instância da API |
| `API_EMAIL` | `admin@ecommerce.local` | Conta de demonstração |
| `API_PASSWORD` | `123456` | Senha de demonstração da instância local |
| `PROFILE` | `load` | `smoke` para validação funcional de baixa carga ou `load` para medição |
| `THINK_TIME_SECONDS` | `1` | Pausa dentro de cada iteração do modelo fechado |

## Como interpretar as métricas

A duração e a taxa de erros da aplicação usam as respostas com o status de sucesso esperado ou HTTP 5xx como denominador. Os 5xx entram também no cálculo da duração. Outros status, inclusive 4xx e código 0 do k6 para falhas sem resposta HTTP, aparecem em `*_status_inesperado` e têm threshold próprio. Os checks de status sinalizam toda resposta diferente da esperada. O check de conteúdo sinaliza JSON inválido nas respostas de sucesso. O login em `setup()` é uma precondição medida pelo check de autenticação, fora dos SLOs do tráfego de carga.
