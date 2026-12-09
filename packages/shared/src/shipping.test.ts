import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyTrayecto, DEFAULT_CARRIER_RATES as R, parcelWeightG, quoteCarrier } from './shipping';
import { computeTotals, type ShippingZoneRule } from './pricing';

const bag = (g: number, q = 1) => ({ weightG: g, quantity: q, requiresShipping: true });

test('clasifica el trayecto desde Medellín', () => {
  assert.equal(classifyTrayecto(R, 'Antioquia', 'itagui'), 'urbano');
  assert.equal(classifyTrayecto(R, 'Antioquia', 'Caicedo'), 'regional');
  assert.equal(classifyTrayecto(R, 'Santander', 'Floridablanca'), 'nacional');
  assert.equal(classifyTrayecto(R, 'Amazonas', 'Leticia'), 'especial');
  assert.equal(classifyTrayecto(R, 'Caldas', 'Manizales'), 'nacional'); // Caldas el departamento no es Caldas (Antioquia)
});

test('peso: productos + empaque por unidad + caja; sin peso usa el valor por defecto', () => {
  assert.equal(parcelWeightG(R, [bag(500, 2)]), 1000 + 60 + 200);
  assert.equal(parcelWeightG(R, [{ weightG: null, quantity: 1, requiresShipping: true }]), 400 + 30 + 200);
  assert.equal(parcelWeightG(R, [{ weightG: 900, quantity: 1, requiresShipping: false }]), 0);
});

test('costo: primer kilo, kilos adicionales, seguro y redondeo', () => {
  const q = quoteCarrier(R, { region: 'Santander', city: 'Floridablanca', lines: [bag(2500)], declaredValueCop: 155000 })!;
  assert.equal(q.billableKg, 3); // 2.500 + 30 + 200 g
  assert.equal(q.freightCop, 17600 + 2 * 4500);
  assert.equal(q.insuranceCop, 1550);
  assert.equal(q.costCop, 28200);
  const min = quoteCarrier(R, { region: 'Antioquia', city: 'Medellín', lines: [bag(250)], declaredValueCop: 5000 })!;
  assert.equal(min.costCop, 8600); // 8.500 + 1 % de 10.000
});

const zones: ShippingZoneRule[] = [
  { id: 'med', name: 'Valle de Aburrá', regions: [], cities: ['Medellín'], rateCop: 7000, freeFromCop: 99000, etaDays: '1-2', isDefault: false },
  { id: 'nal', name: 'Nacional', regions: [], cities: [], rateCop: 16000, freeFromCop: null, etaDays: '3-6', isDefault: true },
];
const line = (price: number, g: number) => ({ kind: 'product' as const, unitPriceCop: price, quantity: 1, requiresShipping: true, weightG: g });

test('checkout: con tarifas activas cobra el costo real; el umbral de envío gratis se respeta', () => {
  const t = computeTotals({ lines: [line(45000, 500)], zones, region: 'Santander', city: 'Floridablanca', carrier: R });
  assert.equal(t.shippingCop, 18100); // 17.600 + 450 → 18.050 → 18.100
  assert.equal(t.zone?.etaDays, '3-5 días hábiles');
  const free = computeTotals({ lines: [line(155000, 2500)], zones, region: 'Antioquia', city: 'Medellín', carrier: R });
  assert.equal(free.shippingCop, 0);
  assert.ok(free.carrier && free.carrier.costCop > 0); // el costo que asume la tienda queda a la vista
  const off = computeTotals({ lines: [line(45000, 500)], zones, region: 'Santander', city: 'Floridablanca', carrier: { ...R, enabled: false } });
  assert.equal(off.shippingCop, 16000);
});
