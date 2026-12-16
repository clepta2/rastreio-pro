# rastreio-pro

API em Cloudflare Worker (JavaScript, sem dependências de runtime) para
validação e detecção de formato de códigos de rastreio de encomendas e
estimativa de frete/prazo. Versão do pacote: `1.0.0`.

## Estado atual (2026-12-15)

- **Sem deployment público confirmado:** em 2026-12-15 o Worker
  `rastreio-pro-api` (nome declarado em `wrangler.toml`) não foi encontrado
  publicado nas contas Cloudflare conectadas consultadas. Por isso este
  README **não promete nenhum host/URL pública** — os exemplos usam
  `$BASE_URL`, que deve ser o endereço da sua própria instância.
- **Eventos reais ainda não integrados:** hoje o código valida o formato
  (incluindo o dígito verificador SRO/UPU S10 dos Correios) e detecta a
  transportadora pelo padrão do código. Apenas o código fictício de
  homologação `AA123456785BR` retorna uma linha do tempo **simulada**.
  Para códigos reais, a resposta indica o formato validado e `eventos: []`;
  consultar movimentação real exige contrato/webservice oficial da
  transportadora (ex.: CWS dos Correios), ainda não configurado aqui.
- **Frete é estimativa:** o cálculo usa fórmula própria (peso cubado
  C×L×A/6000, fator por região e seguro ad valorem de 1%), não é cotação
  oficial de nenhuma transportadora.

## O que ele reconhece

Detecção por formato para: Correios (SRO UPU S10, ex. `AA123456785BR`),
Jadlog (numérico), Loggi (`LGI…`), Total Express (`TEX…`),
Azul Cargo (AWB `577-…`), Mercado Envios (`MEL…`) e Shopee Xpress
(`BR…X`). A lista completa, com padrão e SLA médio declarado, vem de
`GET /api/rastreio/transportadoras`.

## Stack

- `worker.js` — entrada HTTP do Cloudflare Worker (rotas, CORS, limite de
  requisições em memória por IP/chave).
- `rastreio-pro.js` — motor puro: `validarSroS10`,
  `detectarTransportadora`, `rastrearEncomenda`, `calcularFrete`
  (também usável como biblioteca ES module).
- `wrangler.toml` — configuração do Worker (`main = "worker.js"`).
- `test.js` — testes locais (`npm test`, requer Node).

Para rodar localmente, com Wrangler instalado: `npx wrangler dev`.
Não coloque segredos no repositório; qualquer chave futura deve entrar
como secret do Worker, nunca em arquivo versionado.

## Endpoints

| Método | Rota | Descrição |
| --- | --- | --- |
| GET | `/`, `/health`, `/status`, `/api/rastreio/health` | Saúde do serviço e lista de rotas |
| GET | `/api/rastreio/transportadoras` (alias `/api/transportadoras`) | Transportadoras reconhecidas |
| GET | `/api/rastreio/:codigo` ou `/api/rastreio?codigo=…` | Valida/detecta um código (eventos só na simulação de homologação) |
| POST | `/api/rastreio/lote` (alias `/api/rastrear/lote`) | Lote de até 50 códigos: `{"codigos": ["…"]}` |
| GET/POST | `/api/rastreio/frete` (alias `/api/frete/calcular`) | Estimativa de frete/prazo |

Parâmetros de frete: `cepOrigem`, `cepDestino`, `pesoKg`,
`comprimentoCm`, `alturaCm`, `larguraCm`, `valorDeclarado`
(query string ou corpo JSON no POST).

Respostas são JSON. Código curto/inválido retorna HTTP 400; rota
desconhecida, 404; excesso de requisições, 429.

## Exemplos (código fictício)

```bash
BASE_URL="https://SEU-HOST"   # sua instância; nenhum host público é prometido

curl "$BASE_URL/health"
curl "$BASE_URL/api/rastreio/transportadoras"

# Código fictício de homologação (retorna eventos simulados):
curl "$BASE_URL/api/rastreio/AA123456785BR"

curl -X POST "$BASE_URL/api/rastreio/lote" \
  -H 'Content-Type: application/json' \
  -d '{"codigos":["AA123456785BR"]}'

curl -X POST "$BASE_URL/api/rastreio/frete" \
  -H 'Content-Type: application/json' \
  -d '{"cepOrigem":"01001000","cepDestino":"20040002","pesoKg":1,"comprimentoCm":20,"alturaCm":15,"larguraCm":15,"valorDeclarado":100}'
```

## Segurança e privacidade

Um código de rastreio pode revelar a movimentação de uma encomenda
(cidades, datas e entrega). Não exponha código real em instância que você
não controla, em logs públicos ou em prints; para testes e exemplos, use
código fictício como o de homologação acima. Trate códigos recebidos de
clientes como dado sensível de operação.

## Licença

Pendente de confirmação do titular: este repositório ainda não tem arquivo
`LICENSE`. Até a licença ser definida e publicada aqui, nenhum direito de
uso, cópia ou redistribuição deve ser presumido a partir deste README.
