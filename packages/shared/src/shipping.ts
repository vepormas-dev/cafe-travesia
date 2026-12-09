/**
 * Calculadora de envíos por transportadora (Interrapidísimo por defecto). Funciones puras:
 * el servidor la usa para cobrar y el panel para simular, con la misma regla.
 *
 * Costo = primer kilo del trayecto + kilos adicionales + seguro sobre el valor declarado + recargo,
 * redondeado hacia arriba. El peso cobrable es el peso real (producto + empaque) en kilos enteros.
 */
import { z } from 'zod';
import { normalizePlace } from './colombia';

export const TRAYECTOS = ['urbano', 'regional', 'nacional', 'especial'] as const;
export type Trayecto = (typeof TRAYECTOS)[number];

export const TRAYECTO_LABEL: Record<Trayecto, string> = {
  urbano: 'Urbano (misma ciudad o área metropolitana)',
  regional: 'Regional (mismo departamento)',
  nacional: 'Nacional (otro departamento)',
  especial: 'Trayecto especial (zonas de difícil acceso)',
};

export type TrayectoRate = { firstKgCop: number; extraKgCop: number; etaDays: string };

export type CarrierRates = {
  /** Si está apagado, el checkout cobra la tarifa plana de cada zona. */
  enabled: boolean;
  carrier: string;
  originCity: string;
  originRegion: string;
  /** Ciudades que cuentan como trayecto urbano desde el origen. */
  urbanCities: string[];
  specialRegions: string[];
  specialCities: string[];
  trayectos: Record<Trayecto, TrayectoRate>;
  /** Porcentaje que cobra la transportadora sobre el valor declarado (seguro). */
  insurancePct: number;
  minDeclaredCop: number;
  /** Caja y relleno por pedido. */
  packagingG: number;
  /** Empaque por unidad (bolsa, papel). */
  itemPackagingG: number;
  /** Peso que se asume si un producto no tiene peso cargado. */
  defaultItemWeightG: number;
  /** Recargo fijo por pedido (alistamiento, desplazamiento a la oficina). */
  handlingCop: number;
  roundToCop: number;
  updatedAt?: string | null;
};

/**
 * Tarifas de referencia de mostrador para mensajería con origen Medellín (dic. 2026).
 * Son un punto de partida: hay que ajustarlas con la tabla real de la cuenta en Interrapidísimo.
 */
export const DEFAULT_CARRIER_RATES: CarrierRates = {
  enabled: true,
  carrier: 'Interrapidísimo',
  originCity: 'Medellín',
  originRegion: 'Antioquia',
  urbanCities: ['Medellín', 'Envigado', 'Itagüí', 'Sabaneta', 'Bello', 'La Estrella', 'Caldas', 'Copacabana', 'Girardota', 'Barbosa'],
  specialRegions: ['Amazonas', 'Guainía', 'Guaviare', 'Vaupés', 'Vichada', 'San Andrés y Providencia', 'Putumayo'],
  specialCities: [],
  trayectos: {
    urbano: { firstKgCop: 8500, extraKgCop: 2200, etaDays: '1-2 días hábiles' },
    regional: { firstKgCop: 12500, extraKgCop: 3000, etaDays: '2-3 días hábiles' },
    nacional: { firstKgCop: 17600, extraKgCop: 4500, etaDays: '3-5 días hábiles' },
    especial: { firstKgCop: 32000, extraKgCop: 9000, etaDays: '5-8 días hábiles' },
  },
  insurancePct: 1,
  minDeclaredCop: 10000,
  packagingG: 200,
  itemPackagingG: 30,
  defaultItemWeightG: 400,
  handlingCop: 0,
  roundToCop: 100,
  updatedAt: null,
};

export type ShippableLine = { weightG?: number | null; quantity: number; requiresShipping: boolean };

export type CarrierQuote = {
  carrier: string;
  trayecto: Trayecto;
  weightG: number;
  billableKg: number;
  freightCop: number;
  insuranceCop: number;
  handlingCop: number;
  costCop: number;
  etaDays: string;
};

const has = (list: string[], value: string) => {
  const v = normalizePlace(value);
  return v !== '' && list.some((x) => normalizePlace(x) === v);
};

export function classifyTrayecto(rates: CarrierRates, region?: string | null, city?: string | null): Trayecto {
  const r = region ?? '';
  const c = city ?? '';
  if (has(rates.specialCities, c) || has(rates.specialRegions, r)) return 'especial';
  const sameRegion = normalizePlace(r) !== '' && normalizePlace(r) === normalizePlace(rates.originRegion);
  if (has(rates.urbanCities, c) || (has([rates.originCity], c) && (sameRegion || !r))) return 'urbano';
  if (sameRegion) return 'regional';
  return 'nacional';
}

/** Peso del paquete en gramos (productos + empaques). */
export function parcelWeightG(rates: CarrierRates, lines: ShippableLine[]) {
  const items = lines.filter((l) => l.requiresShipping && l.quantity > 0);
  if (!items.length) return 0;
  const goods = items.reduce((s, l) => s + (l.weightG && l.weightG > 0 ? l.weightG : rates.defaultItemWeightG) * l.quantity, 0);
  const units = items.reduce((s, l) => s + l.quantity, 0);
  return goods + units * Math.max(0, rates.itemPackagingG) + Math.max(0, rates.packagingG);
}

const roundUp = (n: number, step: number) => (step > 1 ? Math.ceil(n / step) * step : Math.ceil(n));

export function quoteCarrier(
  rates: CarrierRates,
  input: { region?: string | null; city?: string | null; lines: ShippableLine[]; declaredValueCop: number; weightG?: number },
): CarrierQuote | null {
  const weightG = input.weightG ?? parcelWeightG(rates, input.lines);
  if (weightG <= 0) return null;
  const trayecto = classifyTrayecto(rates, input.region, input.city);
  const tr = rates.trayectos[trayecto];
  const billableKg = Math.max(1, Math.ceil(weightG / 1000));
  const freightCop = tr.firstKgCop + Math.max(0, billableKg - 1) * tr.extraKgCop;
  const declared = Math.max(rates.minDeclaredCop, Math.max(0, input.declaredValueCop));
  const insuranceCop = Math.round((declared * Math.max(0, rates.insurancePct)) / 100);
  const handlingCop = Math.max(0, rates.handlingCop);
  const costCop = roundUp(freightCop + insuranceCop + handlingCop, rates.roundToCop);
  return { carrier: rates.carrier, trayecto, weightG, billableKg, freightCop, insuranceCop, handlingCop, costCop, etaDays: tr.etaDays };
}

const cop = z.number().int().min(0).max(2_000_000);
const places = z.array(z.string().trim().min(1).max(80)).max(200);
const trayectoRate = z.object({ firstKgCop: cop, extraKgCop: cop, etaDays: z.string().trim().min(1).max(40) });

/** Validación de las tarifas guardadas desde el panel (site_content: shipping_rates). */
export const carrierRatesSchema = z.object({
  enabled: z.boolean(),
  carrier: z.string().trim().min(2).max(60),
  originCity: z.string().trim().min(2).max(80),
  originRegion: z.string().trim().min(2).max(80),
  urbanCities: places,
  specialRegions: places,
  specialCities: places,
  trayectos: z.object({ urbano: trayectoRate, regional: trayectoRate, nacional: trayectoRate, especial: trayectoRate }),
  insurancePct: z.number().min(0).max(20),
  minDeclaredCop: cop,
  packagingG: z.number().int().min(0).max(5000),
  itemPackagingG: z.number().int().min(0).max(1000),
  defaultItemWeightG: z.number().int().min(1).max(30000),
  handlingCop: cop,
  roundToCop: z.number().int().min(1).max(5000),
  updatedAt: z.string().max(40).nullable().optional(),
});

/** Mezcla lo guardado con los valores por defecto: una clave nueva nunca rompe el checkout. */
export function parseCarrierRates(raw: unknown): CarrierRates {
  if (!raw || typeof raw !== 'object') return DEFAULT_CARRIER_RATES;
  const r = raw as Partial<CarrierRates>;
  const merged = { ...DEFAULT_CARRIER_RATES, ...r, trayectos: { ...DEFAULT_CARRIER_RATES.trayectos, ...(r.trayectos ?? {}) } };
  const parsed = carrierRatesSchema.safeParse(merged);
  return parsed.success ? (parsed.data as CarrierRates) : DEFAULT_CARRIER_RATES;
}

/** Clave de site_content donde el panel guarda las tarifas. */
export const CARRIER_RATES_KEY = 'shipping_rates';
