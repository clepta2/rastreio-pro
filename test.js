import { RastreioPro } from './rastreio-pro.js';
import worker from './worker.js';

console.log('🧪 Iniciando Bateria de Testes do Rastreio & Frete Pro...');

let pass = 0;
function assert(cond, msg) {
  if (!cond) throw new Error('FALHA: ' + msg);
  pass++;
  console.log('  ✅ ' + msg);
}

// 1. Validação SRO UPU S10
const s10 = RastreioPro.validarSroS10('AA123456785BR');
assert(s10.valido === true, 'Valida formato SRO S10 dos Correios');
assert(s10.dvMatematicoCorreto === true, 'Dígito verificador S10 calculado corretamente (5)');

// 2. Auto-detecção de transportadoras
assert(RastreioPro.detectarTransportadora('MEL98765432101').transportadora === 'mercado-envios', 'Detecta Mercado Envios Full');
assert(RastreioPro.detectarTransportadora('BR261234567890X').transportadora === 'shopee-xpress', 'Detecta Shopee Xpress');
assert(RastreioPro.detectarTransportadora('LGI1122334455').transportadora === 'loggi', 'Detecta Loggi Express');

// 3. Rastreamento completo
const r = RastreioPro.rastrearEncomenda('AA123456785BR');
assert(r.ok === true && r.eventos.length === 4, 'Retorna linha do tempo completa com 4 eventos');

// 4. Cálculo de frete e cubagem
const frete = RastreioPro.calcularFrete({ cepOrigem: '01001000', cepDestino: '20040002', pesoKg: 2.5, comprimentoCm: 30, alturaCm: 20, larguraCm: 20 });
assert(frete.ok === true && frete.cotacoes.length === 4, 'Calcula frete em 4 modalidades');
assert(frete.melhorPreco.valorFrete > 0, 'Determina melhor preço de frete');

// 5. Worker HTTP
const resHttp = await worker.fetch(new Request('https://api.test/api/rastreio/AA123456785BR'));
assert(resHttp.status === 200, 'Worker responde HTTP 200 na rota /api/rastreio/:codigo');
assert(resHttp.headers.get('X-Ponte-Version') === '3.0.0', 'Worker emite cabeçalho X-Ponte-Version');

console.log(`\n🎉 Todos os ${pass} testes do Rastreio Pro passaram com 100% de sucesso!`);
