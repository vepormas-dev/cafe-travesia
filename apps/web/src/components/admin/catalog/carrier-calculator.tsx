'use client';
import { useState } from 'react';
import { Calculator, ExternalLink, Minus, Package, Plus, Save } from 'lucide-react';
import {
  COLOMBIA_REGIONS,
  ORDER_STATUS_LABEL,
  TRAYECTO_LABEL,
  TRAYECTOS,
  formatCOP,
  quoteCarrier,
  type CarrierRates,
  type Trayecto,
} from '@travesia/shared';
import { cn } from '@/lib/cn';
import { saveCarrierRates } from '@/lib/admin/actions/catalog';
import type { ShippingAuditRow, WeightOption } from '@/lib/admin/data/shipping';
import { ChipsInput, Field, Switch, useRunAction } from '../client-ui';
import { Badge, Panel, Table, btn, inputCls, selectCls, td, th } from '../ui';

const OFFICIAL_QUOTE_URL = 'https://www.interrapidisimo.com/';
const num = (v: string) => (v === '' ? 0 : Math.max(0, Math.round(Number(v)) || 0));

export function CarrierCalculator({ rates: initial, variants, audit, canEdit }: { rates: CarrierRates; variants: WeightOption[]; audit: ShippingAuditRow[]; canEdit: boolean }) {
  const [rates, setRates] = useState<CarrierRates>(initial);
  const { run, pending } = useRunAction();
  const dirty = JSON.stringify(rates) !== JSON.stringify(initial);

  // ---------------------------- Simulador ----------------------------
  const [dest, setDest] = useState({ region: 'Santander', city: 'Bucaramanga' });
  const [parcel, setParcel] = useState<Record<string, number>>(() => (variants[0] ? { [variants[0].id]: 1 } : {}));
  const [extraG, setExtraG] = useState(0);
  const picked = variants.filter((v) => (parcel[v.id] ?? 0) > 0);
  const lines = [
    ...picked.map((v) => ({ weightG: v.weightG, quantity: parcel[v.id]!, requiresShipping: true })),
    ...(extraG > 0 ? [{ weightG: extraG, quantity: 1, requiresShipping: true }] : []),
  ];
  const declared = picked.reduce((s, v) => s + v.priceCop * parcel[v.id]!, 0);
  const q = quoteCarrier(rates, { ...dest, lines, declaredValueCop: declared });
  const setQty = (id: string, d: number) => setParcel((p) => ({ ...p, [id]: Math.max(0, Math.min(50, (p[id] ?? 0) + d)) }));

  const tr = (k: Trayecto, patch: Partial<CarrierRates['trayectos'][Trayecto]>) => setRates((r) => ({ ...r, trayectos: { ...r.trayectos, [k]: { ...r.trayectos[k], ...patch } } }));

  // ---------------------------- Auditoría ----------------------------
  const under = audit.filter((a) => a.estimatedCop > a.chargedCop);
  const gap = under.reduce((s, a) => s + (a.estimatedCop - a.chargedCop), 0);

  return (
    <div className="space-y-5">
      <div className="grid gap-5 xl:grid-cols-12">
        <Panel
          className="xl:col-span-7"
          title={<span className="flex items-center gap-2"><Calculator className="size-4 text-ambar-700" /> Calculadora de envíos · {rates.carrier}</span>}
          description="Arma el paquete y el destino: calcula el costo por peso, trayecto y seguro, con la misma regla que cobra el checkout."
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Departamento de destino"><select value={dest.region} onChange={(e) => setDest({ ...dest, region: e.target.value })} className={selectCls}>{COLOMBIA_REGIONS.map((r) => <option key={r}>{r}</option>)}</select></Field>
            <Field label="Ciudad o municipio"><input value={dest.city} onChange={(e) => setDest({ ...dest, city: e.target.value })} className={inputCls} /></Field>
          </div>
          <p className="mt-4 mb-2 flex items-center gap-2 text-[0.8rem] font-medium text-noche/80"><Package className="size-4" /> Contenido del paquete</p>
          <div className="max-h-72 divide-y divide-noche/[0.06] overflow-y-auto rounded-lg border border-noche/[0.08]">
            {variants.length ? variants.map((v) => (
              <div key={v.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                <div className="min-w-0">
                  <p className="truncate text-noche">{v.label}</p>
                  <p className="text-xs text-gris">{v.weightG ? `${v.weightG} g` : `sin peso (se asumen ${rates.defaultItemWeightG} g)`} · {formatCOP(v.priceCop)}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button type="button" aria-label="Quitar uno" className={cn(btn.ghost, btn.sm)} onClick={() => setQty(v.id, -1)}><Minus className="size-3.5" /></button>
                  <span className="w-6 text-center tabular-nums">{parcel[v.id] ?? 0}</span>
                  <button type="button" aria-label="Agregar uno" className={cn(btn.ghost, btn.sm)} onClick={() => setQty(v.id, 1)}><Plus className="size-3.5" /></button>
                </div>
              </div>
            )) : <p className="p-3 text-sm text-gris">No hay productos activos.</p>}
          </div>
          <Field className="mt-3" label="Peso adicional (g)" hint="Para algo que no está en el catálogo: regalos, material POP…"><input type="number" min={0} step={50} value={extraG} onChange={(e) => setExtraG(num(e.target.value))} className={inputCls} /></Field>

          <div className="mt-4 rounded-xl bg-noche p-4 text-crema">
            {q ? (
              <>
                <p className="text-xs text-crema/60">{TRAYECTO_LABEL[q.trayecto]}</p>
                <p className="mt-1 text-3xl font-semibold tabular-nums">{formatCOP(q.costCop)}</p>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-crema/80 sm:grid-cols-4">
                  <div><dt className="text-crema/50">Peso con empaque</dt><dd className="tabular-nums">{(q.weightG / 1000).toLocaleString('es-CO', { maximumFractionDigits: 2 })} kg</dd></div>
                  <div><dt className="text-crema/50">Kilos cobrables</dt><dd className="tabular-nums">{q.billableKg} kg</dd></div>
                  <div><dt className="text-crema/50">Flete</dt><dd className="tabular-nums">{formatCOP(q.freightCop)}</dd></div>
                  <div><dt className="text-crema/50">Seguro ({rates.insurancePct} %)</dt><dd className="tabular-nums">{formatCOP(q.insuranceCop)}</dd></div>
                </dl>
                <p className="mt-2 text-xs text-crema/60">Valor declarado {formatCOP(Math.max(declared, rates.minDeclaredCop))} · entrega {q.etaDays}{q.billableKg > 5 ? ' · más de 5 kg: confirma si va por mensajería o carga' : ''}</p>
              </>
            ) : <p className="text-sm">Agrega al menos un producto o un peso.</p>}
          </div>
          <a href={OFFICIAL_QUOTE_URL} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-ambar-700 hover:underline">
            Verificar con el cotizador oficial de Interrapidísimo <ExternalLink className="size-3" />
          </a>
        </Panel>

        <Panel
          className="xl:col-span-5"
          title="Tarifas de la transportadora"
          description={rates.updatedAt ? `Última actualización: ${new Date(rates.updatedAt).toLocaleDateString('es-CO', { dateStyle: 'medium' })}` : 'Valores de referencia: ajústalos con la tabla real de tu cuenta en Interrapidísimo.'}
          actions={canEdit ? <button type="button" disabled={!dirty || pending} className={cn(btn.primary, btn.sm)} onClick={() => run(() => saveCarrierRates(rates))}><Save className="size-3.5" /> {pending ? 'Guardando…' : 'Guardar'}</button> : null}
        >
          <fieldset disabled={!canEdit} className="space-y-4">
            <Switch checked={rates.enabled} onChange={(v) => setRates({ ...rates, enabled: v })} label="Cobrar el envío por peso y trayecto" description="Apagado: el checkout cobra la tarifa plana de cada zona. El envío gratis por monto de cada zona se respeta siempre." />
            <div className="grid grid-cols-2 gap-3">
              <Field label="Ciudad de origen"><input value={rates.originCity} onChange={(e) => setRates({ ...rates, originCity: e.target.value })} className={inputCls} /></Field>
              <Field label="Departamento de origen"><select value={rates.originRegion} onChange={(e) => setRates({ ...rates, originRegion: e.target.value })} className={selectCls}>{COLOMBIA_REGIONS.map((r) => <option key={r}>{r}</option>)}</select></Field>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-sm">
                <thead><tr className="text-left text-[0.7rem] text-gris uppercase"><th className="pb-1 font-semibold">Trayecto</th><th className="pb-1 font-semibold">1er kilo</th><th className="pb-1 font-semibold">Kilo adicional</th><th className="pb-1 font-semibold">Entrega</th></tr></thead>
                <tbody>
                  {TRAYECTOS.map((k) => (
                    <tr key={k}>
                      <td className="py-1 pr-2 font-medium capitalize text-noche">{k}</td>
                      <td className="py-1 pr-2"><input aria-label={`Primer kilo ${k}`} type="number" min={0} step={100} value={rates.trayectos[k].firstKgCop} onChange={(e) => tr(k, { firstKgCop: num(e.target.value) })} className={cn(inputCls, 'tabular-nums')} /></td>
                      <td className="py-1 pr-2"><input aria-label={`Kilo adicional ${k}`} type="number" min={0} step={100} value={rates.trayectos[k].extraKgCop} onChange={(e) => tr(k, { extraKgCop: num(e.target.value) })} className={cn(inputCls, 'tabular-nums')} /></td>
                      <td className="py-1"><input aria-label={`Entrega ${k}`} value={rates.trayectos[k].etaDays} onChange={(e) => tr(k, { etaDays: e.target.value })} className={inputCls} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Seguro sobre valor declarado (%)"><input type="number" min={0} max={20} step={0.1} value={rates.insurancePct} onChange={(e) => setRates({ ...rates, insurancePct: Math.max(0, Number(e.target.value) || 0) })} className={inputCls} /></Field>
              <Field label="Valor declarado mínimo"><input type="number" min={0} step={1000} value={rates.minDeclaredCop} onChange={(e) => setRates({ ...rates, minDeclaredCop: num(e.target.value) })} className={inputCls} /></Field>
              <Field label="Caja y relleno por pedido (g)"><input type="number" min={0} step={10} value={rates.packagingG} onChange={(e) => setRates({ ...rates, packagingG: num(e.target.value) })} className={inputCls} /></Field>
              <Field label="Empaque por unidad (g)"><input type="number" min={0} step={5} value={rates.itemPackagingG} onChange={(e) => setRates({ ...rates, itemPackagingG: num(e.target.value) })} className={inputCls} /></Field>
              <Field label="Peso si el producto no tiene (g)"><input type="number" min={1} step={50} value={rates.defaultItemWeightG} onChange={(e) => setRates({ ...rates, defaultItemWeightG: Math.max(1, num(e.target.value)) })} className={inputCls} /></Field>
              <Field label="Recargo por pedido" hint="Alistamiento o ir a la oficina"><input type="number" min={0} step={500} value={rates.handlingCop} onChange={(e) => setRates({ ...rates, handlingCop: num(e.target.value) })} className={inputCls} /></Field>
            </div>
            <Field label="Ciudades con trayecto urbano"><ChipsInput value={rates.urbanCities} onChange={(v) => setRates({ ...rates, urbanCities: v })} max={200} /></Field>
            <Field label="Departamentos con trayecto especial"><ChipsInput value={rates.specialRegions} onChange={(v) => setRates({ ...rates, specialRegions: v })} suggestions={COLOMBIA_REGIONS} max={40} /></Field>
            <Field label="Municipios con trayecto especial" hint="Pueblos donde Interrapidísimo cobra reexpedición o trayecto especial"><ChipsInput value={rates.specialCities} onChange={(v) => setRates({ ...rates, specialCities: v })} max={200} /></Field>
          </fieldset>
          {!canEdit ? <p className="mt-3 text-xs text-gris">Solo un administrador puede cambiar las tarifas.</p> : null}
        </Panel>
      </div>

      <Panel
        title="¿Estamos cobrando bien los envíos?"
        description={audit.length ? `Últimos ${audit.length} pedidos con envío, comparados con las tarifas de arriba. ${under.length ? `En ${under.length} se cobró menos de lo que cuesta: ${formatCOP(gap)} que asumió la tienda.` : 'Ninguno quedó por debajo del costo.'}` : 'Aún no hay pedidos con envío.'}
      >
        {audit.length ? (
          <Table>
            <thead><tr><th className={th}>Pedido</th><th className={th}>Destino</th><th className={th}>Trayecto</th><th className={th}>Peso</th><th className={cn(th, 'text-right')}>Cobrado</th><th className={cn(th, 'text-right')}>Costo estimado</th><th className={cn(th, 'text-right')}>Diferencia</th></tr></thead>
            <tbody>
              {audit.map((a) => {
                const diff = a.chargedCop - a.estimatedCop;
                return (
                  <tr key={a.id}>
                    <td className={td}><a href={`/admin/pedidos/${a.id}`} className="font-medium text-noche hover:underline">{a.number}</a><p className="text-xs text-gris">{new Date(a.createdAt).toLocaleDateString('es-CO')} · {ORDER_STATUS_LABEL[a.status] ?? a.status}</p></td>
                    <td className={td}>{a.city}<p className="text-xs text-gris">{a.region}</p></td>
                    <td className={cn(td, 'capitalize')}>{a.trayecto ?? '—'}</td>
                    <td className={cn(td, 'tabular-nums')}>{(a.weightG / 1000).toLocaleString('es-CO', { maximumFractionDigits: 2 })} kg</td>
                    <td className={cn(td, 'text-right tabular-nums')}>{a.chargedCop ? formatCOP(a.chargedCop) : 'Gratis'}</td>
                    <td className={cn(td, 'text-right tabular-nums')}>{formatCOP(a.estimatedCop)}</td>
                    <td className={cn(td, 'text-right')}><Badge tone={diff < 0 ? 'danger' : 'success'}>{diff < 0 ? `−${formatCOP(-diff)}` : `+${formatCOP(diff)}`}</Badge></td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        ) : null}
      </Panel>
    </div>
  );
}

