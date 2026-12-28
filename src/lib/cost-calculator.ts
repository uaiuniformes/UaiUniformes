import type { Order, OrderCostDetails } from './types';

// Tabelas de Custos Médios Padrão para Confecção de Uniformes (Valores Reais Uai Uniformes)
export const DEFAULT_COST_RATES = {
  // Custo unitário de tecido por peça (baseado em consumo médio e preço por kg)
  fabricByMaterial: {
    // Malhas reais fornecidas pelo cliente (calculadas a partir do preço/kg e gramatura média)
    'PP Branco': 7.00,
    'PP Forte': 7.40,
    'PP Especial': 7.51,
    'PV Branco': 7.61,
    'PV Forte': 8.60,
    'PV Mescla': 8.84,
    'PV Especial': 9.44,
    'Piquet PA branca': 14.21,
    'Piquet PA Cor forte': 15.79,
    'Piquet PA cor especial': 16.56,
    'Piquet PA Mescla': 14.78,
    'Dryfit Branco': 7.35,
    'Dryfit Double Furadin': 8.04,
    'Dryfit Cor': 9.11,
    'Oxford': 8.04,
    'Oxfordine': 11.02,
    // Opções genéricas para compatibilidade
    'Malha PV': 8.60,
    'Malha PP': 7.40,
    'Piquet': 15.00,
    'Piquet PV': 14.50,
    'Dryfit': 8.50,
    'JumpDry': 11.50,
    'Polimida Lisa': 16.00,
    'Poliamida CrepICe': 17.50,
    'Poliamida Solution': 18.00,
    'Brim leve': 16.00,
    'Brim pesado': 20.00,
    'Terbrim': 18.00,
    'Tactel Wave': 11.00,
    'Tactel Soft Plus': 12.50,
    'Helanca': 12.00,
    'Gabardine': 16.50,
    'TwoWay': 19.00,
    'Moletom': 26.00,
  } as Record<string, number>,

  // Custo de mão de obra direta (Costureira + Corte) por modelo
  laborByModel: {
    'Tradicional': 4.20,              // Costura R$ 3,00 + Corte R$ 1,20
    'Regata': 4.00,                   // Costura R$ 2,80 + Corte R$ 1,20
    'Polo': 7.50,                     // Costura R$ 6,00 + Corte R$ 1,50
    'Portuguesa': 7.50,               // Costura R$ 6,00 + Corte R$ 1,50
    'Padre': 7.50,
    'Esporte': 5.00,
    'Social': 11.50,                  // Costura R$ 10,00 + Corte R$ 1,50
    'Camisa Tecido Manga Curta': 11.50,
    'Camisa Tecido Manga Longa': 11.50,
    'Bermuda Futebol': 6.20,          // Costura R$ 5,00 + Corte R$ 1,20
    'Calça de Brim c/ cós batido e com Bolsos': 15.00, // Costura R$ 13,00 + Corte R$ 2,00
    'Calça de Brim': 15.00,
    'Calça': 15.00,
    'Bermuda': 6.20,
    'Colete Simples': 6.00,
    'Colete Dupla Face': 10.50,
    'Jaqueta': 18.00,
    'Bobojaco': 24.00,
    'Guarda Pó': 12.00,
    'Moletom': 14.00,
    'Jaleco': 13.00,
    'Pijama Cirurgico': 11.00,
    'Short': 6.00,
    'Avental Pescoço': 4.50,
    'Avental 1/2 Cintura': 3.80,
  } as Record<string, number>,

  // Custo de estamparia por peça
  stampByType: {
    'Lisa': 0.00,
    'Silk': 8.00,                     // R$ 8,00 por peça (independente de ser frente/costas/mangas)
    'Silk Digital (DTF)': 6.00,       // Base média estimada (R$ 50/m + frete calculado na ferramenta)
    'Policromia': 8.00,
    'Bordado': 5.50,
    'Sublimação Total Frente': 7.50,
    'Sublimação Total Costas': 7.50,
    'Sublimação Camisa Total': 14.00,
    'Sublimação Total Mangas': 4.50,
    'Sublimação Parcial A3': 4.80,
    'Sublimação Parcial A4': 3.20,
  } as Record<string, number>,

  // Aviamentos médios (Golas polo, punhos, botões, saquinho individual, etiquetas)
  accessoriesByModel: {
    'Polo': 3.57,                     // Kit punho e gola (R$ 3,57 / und)
    'Portuguesa': 3.57,
    'Social': 2.50,
    'Jaqueta': 6.50,
  } as Record<string, number>,

  defaultTaxPercent: 5.5,             // Média Simples Nacional
  defaultPaymentFeePercent: 2.5,        // Média taxa de cartão/antecipação
  defaultGeneralAccessory: 0.80,        // Embalagem unitária R$ 0,45 (sacola 0,32 + adesivo 0,05 + tag 0,08) + linha/etiquetas R$ 0,35
  dtfMeterRate: 50.00,                 // Preço do metro linear de DTF (largura 58cm)
};

/**
 * Calcula o custo unitário de DTF por peça baseado no consumo de metros, frete e tiragem
 */
export function calculateDtfUnitCost(params: {
  meters: number;
  freight?: number;
  quantity: number;
  meterPrice?: number;
}): {
  totalDtfCost: number;
  unitDtfCost: number;
} {
  const price = params.meterPrice ?? 50.0;
  const meters = Math.max(0, params.meters || 0);
  const freight = Math.max(0, params.freight || 0);
  const qty = Math.max(1, params.quantity || 1);

  const totalDtfCost = meters * price + freight;
  const unitDtfCost = totalDtfCost / qty;

  return {
    totalDtfCost: Math.round(totalDtfCost * 100) / 100,
    unitDtfCost: Math.round(unitDtfCost * 100) / 100,
  };
}

/**
 * Calcula a composição de custos e lucratividade de um pedido
 */
export function calculateOrderCosts(params: {
  model?: string;
  material?: string | string[];
  stampTypes?: string[];
  quantity?: number;
  totalValue?: number;
  customFabricCost?: number;
  customLaborCost?: number;
  customStampCost?: number;
  customStampCostPerPiece?: number;
  dtfMeters?: number;
  dtfFreight?: number;
  customAccessoriesCost?: number;
  taxRatePercent?: number;
  paymentFeePercent?: number;
  rates?: typeof DEFAULT_COST_RATES;
}): OrderCostDetails {
  const rates = params.rates || DEFAULT_COST_RATES;
  const quantity = Math.max(1, params.quantity || 1);
  const totalValue = params.totalValue || 0;
  const model = params.model || 'Tradicional';
  const matName = Array.isArray(params.material) ? params.material[0] : params.material || 'Malha PV';
  const stamps = params.stampTypes && params.stampTypes.length > 0 ? params.stampTypes : ['Silk'];

  // Custo Unitário de Tecido
  const unitFabric = params.customFabricCost !== undefined 
    ? params.customFabricCost / quantity 
    : (rates.fabricByMaterial[matName] ?? 8.60);

  // Custo Unitário de Mão de Obra
  const unitLabor = params.customLaborCost !== undefined 
    ? params.customLaborCost / quantity 
    : (rates.laborByModel[model] ?? 4.20);

  // Custo Unitário de Estampa (soma das técnicas aplicadas ou valor negociado/calculado)
  let unitStamp = 0;
  let dtfCalculationResult: OrderCostDetails['dtfDetails'] = undefined;

  if (params.customStampCostPerPiece !== undefined && params.customStampCostPerPiece !== null) {
    unitStamp = params.customStampCostPerPiece;
  } else if (params.dtfMeters !== undefined && params.dtfMeters !== null && params.dtfMeters > 0) {
    const dtf = calculateDtfUnitCost({
      meters: params.dtfMeters,
      freight: params.dtfFreight || 0,
      quantity,
      meterPrice: rates.dtfMeterRate,
    });
    unitStamp = dtf.unitDtfCost;
    dtfCalculationResult = {
      meters: params.dtfMeters,
      freight: params.dtfFreight || 0,
      meterPrice: rates.dtfMeterRate,
      unitDtfCost: dtf.unitDtfCost,
    };
  } else if (params.customStampCost !== undefined) {
    unitStamp = params.customStampCost / quantity;
  } else {
    // Silk é R$ 8,00 por peça cravado independente de localização, somando outras técnicas se selecionadas
    unitStamp = stamps.reduce((acc, st) => acc + (rates.stampByType[st] ?? 3.00), 0);
  }

  // Custo Unitário de Aviamentos e Embalagem
  const unitAccessories = params.customAccessoriesCost !== undefined 
    ? params.customAccessoriesCost / quantity 
    : ((rates.accessoriesByModel[model] ?? 0) + rates.defaultGeneralAccessory);

  // Custos totais diretos
  const totalFabric = unitFabric * quantity;
  const totalLabor = unitLabor * quantity;
  const totalStamp = unitStamp * quantity;
  const totalAccessories = unitAccessories * quantity;

  // Impostos e Taxas Financeiras
  const taxRate = params.taxRatePercent !== undefined ? params.taxRatePercent : rates.defaultTaxPercent;
  const feeRate = params.paymentFeePercent !== undefined ? params.paymentFeePercent : rates.defaultPaymentFeePercent;
  const totalDeductions = totalValue * ((taxRate + feeRate) / 100);

  // Custo Total e Unitário
  const totalCost = totalFabric + totalLabor + totalStamp + totalAccessories + totalDeductions;
  const unitCost = quantity > 0 ? totalCost / quantity : 0;

  // Lucro Líquido
  const netProfit = totalValue - totalCost;
  const profitMarginPercent = totalValue > 0 ? (netProfit / totalValue) * 100 : 0;

  return {
    fabricCost: Math.round(totalFabric * 100) / 100,
    laborCost: Math.round(totalLabor * 100) / 100,
    stampCost: Math.round(totalStamp * 100) / 100,
    accessoriesCost: Math.round(totalAccessories * 100) / 100,
    taxRatePercent: taxRate,
    paymentFeePercent: feeRate,
    unitCost: Math.round(unitCost * 100) / 100,
    totalCost: Math.round(totalCost * 100) / 100,
    netProfit: Math.round(netProfit * 100) / 100,
    profitMarginPercent: Math.round(profitMarginPercent * 10) / 10,
    customStampCostPerPiece: params.customStampCostPerPiece,
    dtfDetails: dtfCalculationResult,
  };
}

/**
 * Retorna classe e cor de status da margem de lucro
 */
export function getProfitMarginBadge(marginPercent: number): {
  label: string;
  colorClass: string;
  badgeVariant: 'default' | 'secondary' | 'destructive' | 'outline';
} {
  const safeMargin = Number.isFinite(Number(marginPercent)) ? Number(marginPercent) : 0;
  if (safeMargin >= 30) {
    return {
      label: `${safeMargin.toFixed(1)}% Margem Alta`,
      colorClass: 'text-emerald-700 bg-emerald-50 border-emerald-300',
      badgeVariant: 'default',
    };
  }
  if (safeMargin >= 15) {
    return {
      label: `${safeMargin.toFixed(1)}% Margem Normal`,
      colorClass: 'text-amber-700 bg-amber-50 border-amber-300',
      badgeVariant: 'secondary',
    };
  }
  return {
    label: `${safeMargin.toFixed(1)}% Margem Baixa`,
    colorClass: 'text-rose-700 bg-rose-50 border-rose-300',
    badgeVariant: 'destructive',
  };
}
