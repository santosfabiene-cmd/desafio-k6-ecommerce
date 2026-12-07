# Evidências de performance · eCommerce

**Fabiene Santos**  
**Execução:** 07/12/2026 às 19:34:38 (Brasília)  
**Ambiente:** Linux, k6 1.8.0, Node.js 24.22.3 e API didática local no commit `2aa7a155`.

O SLO do trabalho é duração média de até **400 ms** e taxa de erros da aplicação de até **1%** por rota. A execução de baixa carga passou. Com a carga principal, dois endpoints ultrapassaram o SLO.

| Endpoint | Respostas | Média | HTTP 503 | Taxa de 5xx |
| --- | ---: | ---: | ---: | ---: |
| `POST /auth/register` | 31 | 13,59 ms | 0 | 0,00% |
| `GET /auth/me` | 31 | 1,05 ms | 0 | 0,00% |
| `GET /search/products` | 1584 | 1749,77 ms | 0 | 0,00% |
| `GET /orders` | 1584 | 50,73 ms | 428 | 27,02% |

## Achado 1 · demora na busca de produtos

Em `GET /search/products`, a duração média foi de **1749,77 ms** em 1584 respostas HTTP 200. A requisição abaixo usa uma das três combinações de parâmetros de [buscas.json](../test/k6/data/buscas.json).

```http
GET /search/products?q=notebook&page=1&limit=10 HTTP/1.1
Host: 127.0.0.1:3000
```

## Achado 2 · respostas 503 na consulta de pedidos

Em `GET /orders`, **428 de 1584** respostas foram HTTP 503 (**27,02%**). As demais retornaram HTTP 200. O JWT da conta de demonstração veio de `POST /auth/login` em `setup()` e foi reutilizado em todas as consultas. A requisição é somente leitura, tem autorização e dispensa corpo.

```http
GET /orders HTTP/1.1
Host: 127.0.0.1:3000
Authorization: Bearer <JWT retornado pelo login>
```

## Como verificar

1. Consulte [carga-terminal.txt](carga-terminal.txt). Os thresholds que falharam são `busca_duracao` e `pedidos_erros_5xx`. Houve zero iterações descartadas e zero status inesperados.
2. Confira [amostras-http.csv](amostras-http.csv), extraído dos pontos `http_req_duration` da saída JSON da mesma execução. Filtre por `endpoint`. Calcule a média de `duracao_ms` e divida a contagem de status 503 pelo total de respostas da rota.
3. Abra o dashboard HTML da entrega e use [api.js](../test/k6/lib/api.js) para conferir como as duas requisições foram montadas. Cada iteração do cenário aberto inicia as duas em paralelo. No patamar, 45 iterações/s programam cerca de 90 requisições/s em conjunto.

A API do laboratório aplica deliberadamente perfis de degradação conforme a taxa global de requisições observada na janela anterior de um segundo. A busca usa o perfil `abrupt-latency` e a consulta de pedidos usa `gradual-errors`. A taxa de 503 varia entre execuções porque a aplicação sorteia as falhas. [Código da API na revisão testada](https://github.com/tiagotaq/ecommerce_performance_lab_api/tree/2aa7a155eaf4d2de665940fcfa5a9d8cfc5e3119/src).
