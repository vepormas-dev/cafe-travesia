import 'server-only';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { computeTotals, type CarrierRates, type ShippingZoneRule, type Trayecto } from '@travesia/shared';
import { getDb, t } from '@/lib/db';
import { isDemoMode } from '@/lib/env';

export type ShippingAuditRow = {
  id: string;
  number: string;
  createdAt: string;
  city: string;
  region: string;
  status: string;
  subtotalCop: number;
  chargedCop: number;
  estimatedCop: number;
  trayecto: Trayecto | null;
  weightG: number;
};

export type WeightOption = { id: string; label: string; weightG: number | null; priceCop: number };

/** Productos y variantes activos con su peso, para armar un paquete en la calculadora. */
export async function listShippableVariants(): Promise<WeightOption[]> {
  if (isDemoMode()) return [];
  const rows = await getDb()
    .select({ id: t.productVariants.id, product: t.products.name, variant: t.productVariants.name, weightG: t.productVariants.weightG, priceCop: t.productVariants.priceCop, kind: t.products.kind })
    .from(t.productVariants)
    .innerJoin(t.products, eq(t.products.id, t.productVariants.productId))
    .where(and(eq(t.products.isActive, true), eq(t.productVariants.isActive, true)))
    .orderBy(t.products.sortOrder, t.productVariants.sortOrder);
  return rows
    .filter((r) => r.kind !== 'experience')
    .map((r) => ({ id: r.id, label: `${r.product} · ${r.variant}`, weightG: r.weightG, priceCop: r.priceCop }));
}

/** Últimos pedidos con envío: lo que se cobró frente a lo que cuesta con las tarifas actuales. */
export async function shippingAudit(rates: CarrierRates, zones: ShippingZoneRule[], limit = 30): Promise<ShippingAuditRow[]> {
  if (isDemoMode()) return [];
  const db = getDb();
  const orders = await db
    .select({ id: t.orders.id, number: t.orders.number, createdAt: t.orders.createdAt, status: t.orders.status, address: t.orders.shippingAddress, subtotalCop: t.orders.subtotalCop, shippingCop: t.orders.shippingCop })
    .from(t.orders)
    .where(eq(t.orders.requiresShipping, true))
    .orderBy(desc(t.orders.createdAt))
    .limit(limit);
  if (!orders.length) return [];
  const items = await db
    .select({ orderId: t.orderItems.orderId, quantity: t.orderItems.quantity, unitPriceCop: t.orderItems.unitPriceCop, itemKind: t.orderItems.itemKind, weightG: t.productVariants.weightG })
    .from(t.orderItems)
    .leftJoin(t.productVariants, eq(t.productVariants.id, t.orderItems.variantId))
    .where(inArray(t.orderItems.orderId, orders.map((o) => o.id)));
  const live = { ...rates, enabled: true };
  return orders
    .filter((o) => o.address?.city)
    .map((o) => {
      const lines = items
        .filter((i) => i.orderId === o.id)
        .map((i) => ({ kind: i.itemKind === 'course' ? ('course' as const) : ('product' as const), unitPriceCop: i.unitPriceCop, quantity: i.quantity, requiresShipping: i.itemKind !== 'course', weightG: i.weightG }));
      const totals = computeTotals({ lines, zones, region: o.address!.region, city: o.address!.city, carrier: live });
      return {
        id: o.id,
        number: o.number,
        createdAt: o.createdAt.toISOString(),
        city: o.address!.city,
        region: o.address!.region,
        status: o.status,
        subtotalCop: o.subtotalCop,
        chargedCop: o.shippingCop,
        estimatedCop: totals.carrier?.costCop ?? 0,
        trayecto: totals.carrier?.trayecto ?? null,
        weightG: totals.carrier?.weightG ?? 0,
      };
    });
}
