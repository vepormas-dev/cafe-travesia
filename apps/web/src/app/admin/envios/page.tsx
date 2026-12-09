import { Suspense } from 'react';
import type { Metadata } from 'next';
import { staffPage } from '@/lib/admin/guard';
import { listZones } from '@/lib/admin/data/catalog';
import { listShippableVariants, shippingAudit } from '@/lib/admin/data/shipping';
import { getCarrierRates } from '@/lib/data/catalog';
import { PageHeader, PageSkeleton } from '@/components/admin/ui';
import { ZonesManager } from '@/components/admin/catalog/plans-zones';
import { CarrierCalculator } from '@/components/admin/catalog/carrier-calculator';

export const metadata: Metadata = { title: 'Envíos' };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton rows={6} />}>
      <Zones />
    </Suspense>
  );
}

async function Zones() {
  const { isAdmin } = await staffPage('/admin/envios');
  const [zones, rates, variants] = await Promise.all([listZones(), getCarrierRates(), listShippableVariants()]);
  const rules = zones.map((z) => ({ id: z.id, name: z.name, regions: z.regions ?? [], cities: z.cities ?? [], rateCop: z.rateCop, freeFromCop: z.freeFromCop, etaDays: z.etaDays, isDefault: z.isDefault }));
  const audit = await shippingAudit(rates, rules);
  return (
    <>
      <PageHeader eyebrow="Catálogo" title="Envíos" description="Costo real por Interrapidísimo según peso y destino, zonas con envío gratis por monto y control de lo que se ha cobrado." />
      <CarrierCalculator rates={rates} variants={variants} audit={audit} canEdit={isAdmin} />
      <h2 className="mt-8 mb-3 font-display text-xl text-noche">Zonas de envío</h2>
      <p className="mb-4 max-w-3xl text-sm text-gris">Cada zona define desde qué monto el envío es gratis y, si la calculadora está apagada, la tarifa plana que se cobra.</p>
      <ZonesManager carrierOn={rates.enabled} zones={zones.map((z) => ({ id: z.id, name: z.name, regions: z.regions ?? [], cities: z.cities ?? [], rateCop: z.rateCop, freeFromCop: z.freeFromCop, etaDays: z.etaDays, isDefault: z.isDefault, sortOrder: z.sortOrder }))} />
    </>
  );
}
