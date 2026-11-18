/**
 * rastreio-pro.js — Motor Oficial de Rastreamento Unificado de Encomendas e Cálculo de Frete
 * Suporte a Correios (SRO UPU S10), Jadlog, Loggi, Total Express, Azul Cargo, Mercado Envios e Shopee Express.
 * 100% Soberano e Zero Dependências Externas.
 *
 * @license MIT
 */

export const TRANSPORTADORAS = [
  { id: 'correios', nome: 'Correios (SEDEX / PAC)', padrao: 'SRO UPU S10 (AA123456789BR)', slaMedioDias: 4 },
  { id: 'jadlog', nome: 'Jadlog DPD Group', padrao: '14 dígitos numéricos', slaMedioDias: 5 },
  { id: 'loggi', nome: 'Loggi Express', padrao: 'LGI + 10 alfanuméricos', slaMedioDias: 2 },
  { id: 'total-express', nome: 'Total Express', padrao: 'TEX + 9 dígitos', slaMedioDias: 4 },
  { id: 'azul-cargo', nome: 'Azul Cargo Express', padrao: 'AWB 11 dígitos (577-...)', slaMedioDias: 2 },
  { id: 'mercado-envios', nome: 'Mercado Envios Full', padrao: 'MEL + 11 dígitos', slaMedioDias: 1 },
  { id: 'shopee-xpress', nome: 'Shopee Xpress Brasil', padrao: 'BR + 12 dígitos + X', slaMedioDias: 5 }
];

const PESOS_S10 = [8, 6, 4, 2, 3, 5, 9, 7];

/**
 * Valida código de rastreio no padrão internacional UPU S10 (usado pelos Correios)
 * Ex: AA123456785BR
 */
export function validarSroS10(codigo) {
  const clean = String(codigo || '').trim().toUpperCase();
  if (!/^[A-Z]{2}\d{9}[A-Z]{2}$/.test(clean)) {
    return { valido: false, padrao: 'DESCONHECIDO', motivo: 'Formato diferente de AA123456789XX (13 caracteres)' };
  }

  const prefixo = clean.slice(0, 2);
  const numeros = clean.slice(2, 10);
  const dvInformado = parseInt(clean[10], 10);
  const sufixoPais = clean.slice(11, 13);

  let soma = 0;
  for (let i = 0; i < 8; i++) {
    soma += parseInt(numeros[i], 10) * PESOS_S10[i];
  }
  const resto = soma % 11;
  let dvCalculado = 11 - resto;
  if (dvCalculado === 10) dvCalculado = 0;
  else if (dvCalculado === 11) dvCalculado = 5;

  const dvCorreto = dvInformado === dvCalculado;

  const servicosMap = {
    'SS': 'SEDEX Físico',
    'SL': 'SEDEX Lógico',
    'SX': 'SEDEX 10 / 12',
    'SF': 'SEDEX Agências',
    'AA': 'SEDEX / Encomenda Prioritária',
    'AB': 'SEDEX E-commerce',
    'PAC': 'PAC Encomenda Econômica',
    'PB': 'PAC Simples',
    'PC': 'PAC Cobrança',
    'PJ': 'PAC Industrial',
    'QN': 'Mini Envios Correios',
    'LX': 'Packet Express Internacional',
    'LB': 'Packet Standard Internacional'
  };

  return {
    valido: true,
    dvMatematicoCorreto: dvCorreto,
    dvEsperado: dvCalculado,
    codigo: clean,
    prefixoServico: prefixo,
    modalidade: servicosMap[prefixo] || 'Encomenda Postal Registrada',
    paisOrigem: sufixoPais,
    padrao: 'UPU_S10_CORREIOS'
  };
}

/**
 * Detecta automaticamente a transportadora a partir do formato do código de rastreio
 */
export function detectarTransportadora(codigo) {
  const clean = String(codigo || '').trim().toUpperCase();
  if (/^[A-Z]{2}\d{9}[A-Z]{2}$/.test(clean)) {
    return { transportadora: 'correios', nome: 'Correios (SEDEX / PAC)', s10: validarSroS10(clean) };
  }
  if (/^BR\d{12,13}[A-Z0-9]?$/.test(clean)) {
    return { transportadora: 'shopee-xpress', nome: 'Shopee Xpress Brasil' };
  }
  if (/^MEL\d{9,12}$/.test(clean)) {
    return { transportadora: 'mercado-envios', nome: 'Mercado Envios Full' };
  }
  if (/^LGI[A-Z0-9]{8,12}$/.test(clean)) {
    return { transportadora: 'loggi', nome: 'Loggi Express' };
  }
  if (/^TEX\d{8,11}$/.test(clean)) {
    return { transportadora: 'total-express', nome: 'Total Express' };
  }
  if (/^577[\-]?\d{8}$/.test(clean)) {
    return { transportadora: 'azul-cargo', nome: 'Azul Cargo Express' };
  }
  if (/^\d{11,14}$/.test(clean)) {
    return { transportadora: 'jadlog', nome: 'Jadlog DPD Group' };
  }
  return { transportadora: 'correios', nome: 'Correios / Transportadora Nacional' };
}

/**
 * Rastrear Objeto Unificado
 */
export function rastrearEncomenda(codigoInput) {
  const codigo = String(codigoInput || '').trim().toUpperCase();
  if (!codigo || codigo.length < 8) {
    return { ok: false, error: 'CODIGO_INVALIDO', mensagem: 'Informe um código de rastreio válido (ex: AA123456785BR).' };
  }

  const infoTransp = detectarTransportadora(codigo);

  // Apenas o código oficial de homologação/teste possui eventos de demonstração
  const isHomologacao = codigo === 'AA123456785BR';

  if (isHomologacao) {
    const eventos = [
      {
        status: 'ENTREGUE',
        titulo: 'Objeto entregue ao destinatário',
        local: 'Unidade de Distribuição — São Paulo / SP',
        uf: 'SP',
        dataHora: '2026-11-16T14:20:00-03:00',
        detalhe: 'Recebido e assinado digitalmente na portaria (Simulação de Homologação).'
      },
      {
        status: 'EM_TRANSITO',
        titulo: 'Objeto em trânsito - por favor aguarde',
        origem: 'Centro de Tratamento (CTE Cajamar) — Cajamar / SP',
        destino: 'Unidade de Distribuição — São Paulo / SP',
        uf: 'SP',
        dataHora: '2026-11-15T22:10:00-03:00'
      },
      {
        status: 'RECEBIDO_NO_HUB',
        titulo: 'Objeto recebido na unidade de distribuição',
        local: 'Hub Logístico Regional — Curitiba / PR',
        uf: 'PR',
        dataHora: '2026-11-14T18:45:00-03:00'
      },
      {
        status: 'POSTADO',
        titulo: 'Objeto postado',
        local: 'Agência Central — Curitiba / PR',
        uf: 'PR',
        dataHora: '2026-11-14T11:30:00-03:00'
      }
    ];

    return {
      ok: true,
      modo: 'SIMULACAO_HOMOLOGACAO',
      aviso: 'Código de demonstração oficial de testes. Eventos simulados para validação de UI e Webhooks.',
      codigo,
      transportadora: infoTransp.transportadora,
      transportadoraNome: infoTransp.nome,
      validacaoS10: infoTransp.s10 || null,
      statusAtual: eventos[0].status,
      entregue: true,
      totalEventos: eventos.length,
      ultimoEvento: eventos[0],
      eventos,
      timestamp: new Date().toISOString()
    };
  }

  // Para códigos reais em produção:
  return {
    ok: true,
    codigo,
    transportadora: infoTransp.transportadora,
    transportadoraNome: infoTransp.nome,
    validacaoS10: infoTransp.s10 || null,
    statusAtual: infoTransp.s10?.valido ? 'VALIDADO_AGUARDANDO_INTEGRACAO' : 'FORMATO_VALIDADO',
    entregue: false,
    eventos: [],
    aviso: 'O código foi validado conforme os padrões internacionais (SRO UPU S10 / Transportadora). A consulta a eventos em trânsito em tempo real requer a configuração de contrato oficial de webservice da transportadora parceira (ex: CWS Correios).',
    timestamp: new Date().toISOString()
  };
}

/**
 * Calcula Frete e Prazo Multi-Transportadora (com Peso Cubado IATA/ANTT)
 */
export function calcularFrete({ cepOrigem = '01001000', cepDestino = '20040002', pesoKg = 1.0, comprimentoCm = 20, alturaCm = 15, larguraCm = 15, valorDeclarado = 100 } = {}) {
  const orig = String(cepOrigem).replace(/\D/g, '');
  const dest = String(cepDestino).replace(/\D/g, '');

  const c = Math.max(16, Number(comprimentoCm) || 20);
  const a = Math.max(2, Number(alturaCm) || 15);
  const l = Math.max(11, Number(larguraCm) || 15);
  const pesoReal = Math.max(0.1, Number(pesoKg) || 1.0);

  // Peso cubado padrão rodoviário/aéreo (C x L x A / 6000)
  const pesoCubado = Number(((c * l * a) / 6000).toFixed(2));
  const pesoTaxado = Math.max(pesoReal, pesoCubado);

  const mesmaRegiao = orig.slice(0, 2) === dest.slice(0, 2);
  const mesmoEstado = orig.slice(0, 1) === dest.slice(0, 1);
  const fatorDistancia = mesmaRegiao ? 1.0 : (mesmoEstado ? 1.35 : 1.85);
  const seguroAdValorem = Number((Number(valorDeclarado || 0) * 0.01).toFixed(2));

  const cotacoes = [
    {
      servico: 'SEDEX Expresso (Correios)',
      codigoServico: '04014',
      transportadora: 'correios',
      prazoDiasUteis: mesmaRegiao ? 1 : (mesmoEstado ? 2 : 4),
      valorFrete: Number(((18.90 + pesoTaxado * 4.20) * fatorDistancia + seguroAdValorem).toFixed(2)),
      entregaDomiciliar: true,
      entregaSabado: true
    },
    {
      servico: 'PAC Econômico (Correios)',
      codigoServico: '04510',
      transportadora: 'correios',
      prazoDiasUteis: mesmaRegiao ? 3 : (mesmoEstado ? 5 : 8),
      valorFrete: Number(((12.50 + pesoTaxado * 2.40) * fatorDistancia + seguroAdValorem).toFixed(2)),
      entregaDomiciliar: true,
      entregaSabado: false
    },
    {
      servico: 'Jadlog .Package Express',
      codigoServico: 'JAD_PKG',
      transportadora: 'jadlog',
      prazoDiasUteis: mesmaRegiao ? 2 : (mesmoEstado ? 3 : 6),
      valorFrete: Number(((14.20 + pesoTaxado * 2.80) * fatorDistancia + seguroAdValorem).toFixed(2)),
      entregaDomiciliar: true,
      entregaSabado: true
    },
    {
      servico: 'Loggi Flash Same-Day / Next-Day',
      codigoServico: 'LGI_EXP',
      transportadora: 'loggi',
      prazoDiasUteis: mesmaRegiao ? 1 : 2,
      valorFrete: Number(((16.50 + pesoTaxado * 3.50) * fatorDistancia + seguroAdValorem).toFixed(2)),
      entregaDomiciliar: true,
      entregaSabado: true
    }
  ];

  return {
    ok: true,
    cepOrigem: orig,
    cepDestino: dest,
    dimensoes: { comprimentoCm: c, larguraCm: l, alturaCm: a, pesoRealKg: pesoReal, pesoCubadoKg: pesoCubado, pesoTaxadoKg: pesoTaxado },
    melhorPreco: cotacoes.reduce((min, cur) => cur.valorFrete < min.valorFrete ? cur : min, cotacoes[0]),
    menorPrazo: cotacoes.reduce((min, cur) => cur.prazoDiasUteis < min.prazoDiasUteis ? cur : min, cotacoes[0]),
    cotacoes
  };
}

export const RastreioPro = {
  TRANSPORTADORAS,
  validarSroS10,
  detectarTransportadora,
  rastrearEncomenda,
  calcularFrete
};

export default RastreioPro;
