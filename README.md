# rastreio-pro

API em Cloudflare Worker para códigos de rastreio de encomendas: valida o formato, identifica a transportadora, estima frete e prazo e, na consulta individual, busca os eventos reais do objeto nos Correios com a credencial de quem chama.

Base pública: `https://rastreio-pro-api.lukbras847.workers.dev` — versão 1.8.0.

## O que a API faz

- Valida códigos no padrão UPU S10 dos Correios, incluindo o dígito verificador, e reconhece 15 formatos de transportadoras (Correios, Jadlog, Loggi, Total Express, Azul Cargo, Mercado Envios e Shopee Xpress, entre outras).
- Estima frete e prazo por fórmula própria: peso cubado (C×L×A/6000), fator por região e seguro ad valorem de 1%. É estimativa calculada na API, não cotação da transportadora.
- Na consulta individual de um código S10 válido, com os headers `X-Correios-Usuario` e `X-Correios-Codigo-Acesso` (credencial do contrato Correios de quem chama), consulta o SRO oficial dos Correios e devolve os eventos reais do objeto, com `rastreioReal: true`. A credencial é usada só naquela requisição: não é gravada nem devolvida na resposta.
- Sem credencial, a consulta devolve a validação do código, a transportadora detectada e a estimativa, com `rastreioReal: false`.
- Para homologação, `?simular=true` na consulta individual devolve uma linha do tempo simulada do código.

## Rotas

| Método | Rota | Descrição |
| --- | --- | --- |
| GET | `/health` | Estado do serviço, versão e modos de rastreio |
| GET | `/api/rastreio/transportadoras` | Formatos reconhecidos, com padrão e transportadora |
| GET | `/api/rastreio/{codigo}` | Validação, detecção e, com a credencial do chamador, eventos reais |
| POST | `/api/rastreio/lote` | Lote de até 50 códigos: `{"codigos": ["..."]}` |
| GET, POST | `/api/rastreio/frete` | Estimativa de frete e prazo |
| GET | `/fontes` | Fontes e regras usadas |
| GET | `/openapi.json` | Especificação OpenAPI |

Parâmetros do frete: `cepOrigem`, `cepDestino`, `pesoKg`, `comprimentoCm`, `alturaCm`, `larguraCm`, `valorDeclarado` (na query ou no corpo JSON do POST).

## Uso

```bash
curl "https://rastreio-pro-api.lukbras847.workers.dev/api/rastreio/AA123456785BR"
curl "https://rastreio-pro-api.lukbras847.workers.dev/api/rastreio/transportadoras"
```

Leitura pública, sem chave. Cota antiabuso de 60 requisições por minuto por IP. Código inválido responde 400; rota desconhecida, 404; excesso, 429.

## Código

- `worker.js` — entrada HTTP do Worker (rotas, CORS, limite por IP).
- `rastreio-pro.js` — motor puro (`validarSroS10`, `detectarTransportadora`, `rastrearEncomenda`, `calcularFrete`), usável também como biblioteca ES module.
- `test.js` — testes locais (`npm test`, requer Node).
