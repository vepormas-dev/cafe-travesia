/**
 * Pendientes de la página (diciembre 2026): merch, miel y prensa francesa, fotos nuevas de las
 * presentaciones de café y pesos de envío de los accesorios. Idempotente: se puede correr varias veces.
 *
 * - Crea o actualiza 8 productos (miel, prensa francesa, 3 camisetas, 3 tote bags) con sus fotos.
 * - Pone las fotos nuevas de las presentaciones como foto principal de cada café (las anteriores
 *   quedan en la galería).
 * - Carga el peso de cada accesorio para que la calculadora de envíos cobre por peso real.
 *
 *   DB_DRIVER=gateway DB_GATEWAY_URL=… DB_GATEWAY_SECRET=… npx tsx scripts/catalogo-merch-2026-12.ts
 */
import { createHash } from 'node:crypto';
import { and, eq, inArray, notInArray } from 'drizzle-orm';
import { getDb, isDbConfigured } from '../src/client';
import * as s from '../src/schema';

const MEDIA = 'https://media.cafetravesia.co/productos/2026/12/2026/12';
const img = (f: string) => `${MEDIA}/${f}.webp`;

const sid = (key: string) => {
  const h = createHash('sha1').update(`cafe-travesia:${key}`).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
};

type Variant = { name: string; weightG: number; priceCop: number; sku: string; stock: number };
type NewProduct = Omit<typeof s.products.$inferInsert, 'id'> & { slug: string; variants: Variant[] };

const SIZES = ['S', 'M', 'L', 'XL'] as const;
const tallas = (base: string, priceCop: number): Variant[] =>
  SIZES.map((t) => ({ name: `Talla ${t}`, weightG: 220, priceCop, sku: `${base}-${t}`, stock: 10 }));

const ARTE = {
  oso: 'arte de **oso de anteojos**, frailejón, granos de café y sombrero aguadeño',
  carro: 'arte del **carro Carpati amarillo** cargado de café',
  chiva: 'arte de la **chiva roja** del municipio de Caicedo',
};

const merch = (p: Omit<NewProduct, 'kind' | 'badges' | 'isFeatured' | 'subscriptionEligible' | 'seoTitle' | 'seoDescription'> & { seo: string }): NewProduct => {
  const { seo, ...rest } = p;
  return { kind: 'merch', badges: ['Nuevo'], isFeatured: false, subscriptionEligible: false, seoTitle: `${p.name} | Café Travesía`, seoDescription: seo, ...rest };
};

const products: NewProduct[] = [
  merch({
    slug: 'miel-de-abejas-multifloral-caicedo',
    name: 'Miel de abejas multifloral',
    subtitle: 'Caicedo, Antioquia · 370 g · 100 % pura',
    category: 'Despensa de Caicedo',
    originRegion: 'Caicedo, Antioquia',
    description: 'Miel de abejas **multifloral y 100 % pura** de **Caicedo, Antioquia**, en frasco de **370 g**.\n\nPerfecta para endulzar tu café, en el desayuno o como regalo de nuestra tierra.',
    story: 'Viene de las mismas montañas donde se cultiva nuestro café: las abejas recorren las flores de Caicedo y de ahí sale una miel con el sabor de la región.',
    imageUrl: img('20dab2cc151fb40c7b19'),
    gallery: [img('20dab2cc151fb40c7b19'), img('17b745dd0161e1669c68'), img('648f8c349c97ce1b6416'), img('f4b79730b40bae12a8d5')],
    sortOrder: 40,
    seo: 'Miel de abejas multifloral 100 % pura de Caicedo, Antioquia, en frasco de 370 g. Ideal para endulzar el café. Envío a toda Colombia.',
    variants: [{ name: '370 g', weightG: 520, priceCop: 25000, sku: 'CT-MIEL-370', stock: 30 }],
  }),
  {
    slug: 'prensa-francesa-350-ml',
    name: 'Prensa francesa 350 ml',
    subtitle: 'Vidrio borosilicato con tapa de bambú',
    kind: 'accessory',
    category: 'Métodos de preparación',
    description: 'Prensa francesa de **350 ml** en **vidrio borosilicato**, resistente al calor, con **tapa de bambú**.\n\nPrepara un café de cuerpo pleno en 4 minutos: café de molienda gruesa, agua caliente, esperar y presionar.',
    brewMethods: ['Prensa francesa'],
    imageUrl: img('380230149e23a2cc0e2f'),
    gallery: [img('380230149e23a2cc0e2f')],
    badges: ['Nuevo'],
    isFeatured: false,
    subscriptionEligible: false,
    sortOrder: 26,
    seoTitle: 'Prensa francesa 350 ml de vidrio y bambú | Café Travesía',
    seoDescription: 'Prensa francesa de 350 ml en vidrio borosilicato con tapa de bambú, para un café de cuerpo pleno en casa. Envío a toda Colombia.',
    variants: [{ name: 'Unidad', weightG: 550, priceCop: 35000, sku: 'CT-PRENSA-350', stock: 15 }],
  },
  merch({
    slug: 'camiseta-arte-oso',
    name: 'Camiseta Arte Oso',
    subtitle: 'Algodón · oso de anteojos, frailejón y café',
    category: 'Ropa',
    description: `Camiseta de **algodón** con ${ARTE.oso}.\n\nLa foto muestra el arte del estampado.`,
    imageUrl: img('8f817ea970f194ab74d9'),
    gallery: [img('8f817ea970f194ab74d9')],
    sortOrder: 50,
    seo: 'Camiseta de algodón Café Travesía con arte de oso de anteojos, frailejón, granos de café y sombrero. Tallas S a XL.',
    variants: tallas('CT-CAM-OSO', 60000),
  }),
  merch({
    slug: 'camiseta-arte-carro',
    name: 'Camiseta Arte Carro',
    subtitle: 'Algodón · carro Carpati amarillo lleno de café',
    category: 'Ropa',
    description: `Camiseta de **algodón** con ${ARTE.carro}.`,
    imageUrl: img('5261a437c101350c4a84'),
    gallery: [img('5261a437c101350c4a84'), img('bde5eb3cb74c933848b4'), img('a092f5a30ca7e9005d88')],
    sortOrder: 51,
    seo: 'Camiseta de algodón Café Travesía con arte del carro Carpati amarillo lleno de café. Tallas S a XL.',
    variants: tallas('CT-CAM-CARRO', 60000),
  }),
  merch({
    slug: 'camiseta-arte-chiva',
    name: 'Camiseta Arte Chiva',
    subtitle: 'Algodón · chiva roja de Caicedo',
    category: 'Ropa',
    description: `Camiseta de **algodón** con ${ARTE.chiva}.`,
    imageUrl: img('7b0aa65f4e075368d673'),
    gallery: [img('7b0aa65f4e075368d673'), img('bda54f4132f40741ca27'), img('c8f703f7f72cb46ec79b'), img('a22c6f96b1baf3cec4cd')],
    sortOrder: 52,
    seo: 'Camiseta de algodón Café Travesía con arte de la chiva roja del municipio de Caicedo, Antioquia. Tallas S a XL.',
    variants: tallas('CT-CAM-CHIVA', 60000),
  }),
  merch({
    slug: 'tote-bag-arte-oso',
    name: 'Tote bag Arte Oso',
    subtitle: 'Bolso de mano · oso de anteojos y café',
    category: 'Bolsos',
    description: `Bolso de mano en tela con ${ARTE.oso}. Amplio para el mercado, el computador o el día a día.`,
    imageUrl: img('81cff7b04c90106fcad2'),
    gallery: [img('81cff7b04c90106fcad2'), img('fe5262774637b96b132b'), img('467a7b63ed145f7c81b5'), img('d38c82c924e7b61ef42f')],
    sortOrder: 55,
    seo: 'Tote bag Café Travesía con arte de oso de anteojos, frailejón, granos de café y sombrero. Bolso de mano en tela.',
    variants: [{ name: 'Unidad', weightG: 180, priceCop: 35000, sku: 'CT-TOTE-OSO', stock: 20 }],
  }),
  merch({
    slug: 'tote-bag-arte-carro',
    name: 'Tote bag Arte Carro',
    subtitle: 'Bolso de mano · carro Carpati amarillo',
    category: 'Bolsos',
    description: `Bolso de mano en tela con ${ARTE.carro}. Amplio para el mercado, el computador o el día a día.`,
    imageUrl: img('19960560a72cdfc22fe0'),
    gallery: [img('19960560a72cdfc22fe0')],
    sortOrder: 56,
    seo: 'Tote bag Café Travesía con arte del carro Carpati amarillo lleno de café. Bolso de mano en tela.',
    variants: [{ name: 'Unidad', weightG: 180, priceCop: 35000, sku: 'CT-TOTE-CARRO', stock: 20 }],
  }),
  merch({
    slug: 'tote-bag-arte-chiva',
    name: 'Tote bag Arte Chiva',
    subtitle: 'Bolso de mano · chiva roja de Caicedo · doble estampado',
    category: 'Bolsos',
    description: `Bolso de mano en tela con ${ARTE.chiva}, con **doble estampado**.`,
    imageUrl: img('f8b6eb083f98f8f19ac9'),
    gallery: [img('f8b6eb083f98f8f19ac9'), img('1b72c2f3decc711f163f'), img('05b836f9a4d655342ca1'), img('88e1f2219f1535324842')],
    sortOrder: 57,
    seo: 'Tote bag Café Travesía con arte de la chiva roja de Caicedo y doble estampado. Bolso de mano en tela.',
    variants: [{ name: 'Unidad', weightG: 200, priceCop: 40000, sku: 'CT-TOTE-CHIVA', stock: 20 }],
  }),
];

/** Fotos nuevas de las presentaciones de café (van primero; las anteriores siguen en la galería). */
const coffeePhotos: Record<string, string[]> = {
  'cafe-travesia-especial-340-gr': ['b4d11eaea981c78463c9', '68b8786ad7ceccc3a8d3', '03c7edbace299502b835', 'ed7df393f3daa3564c2c', 'ee69de773c9e97dcf115'],
  'cafe-travesia-sabor-colombia-250gr': ['30a0913074c0efcdbcda', '002534ef9578d33cf238'],
  'cafe-travesia-sabor-colombia-500gr': ['3919b2866834dd3df0f3', '3d8ec19be5af9770a6ed'],
  'cafe-travesia-especial-2500gr': ['ee236fa84c171e07d5ff'],
};

/** Peso de envío (producto con su caja) de los accesorios que ya estaban en la tienda. */
const accessoryWeights: Record<string, number> = {
  'CT-ACC-20': 900, // Chemex 6 tazas
  'CT-ACC-21': 450, // Dripper de cerámica
  'CT-ACC-22': 150, // Dripper acrílico
  'CT-ACC-23': 500, // AeroPress
  'CT-ACC-24': 500, // Moka 3 tazas
  'CT-ACC-25': 700, // Gramera
  'CT-ACC-30': 80, // Filtro V60 x40
  'CT-ACC-31': 300, // Filtro Chemex
  'CT-ACC-32': 60, // Filtro AeroPress x100
};

export async function cargarMerch(log = console.log) {
  if (!isDbConfigured()) throw new Error('Configura la base de datos antes de cargar el catálogo.');
  const db = getDb();

  for (const { variants, ...p } of products) {
    const id = sid(`product:${p.slug}`);
    const values = { ...p, id, isActive: true };
    const { id: _id, slug: _slug, ...update } = values;
    await db.insert(s.products).values(values).onDuplicateKeyUpdate({ set: update });
    const [row] = await db.select({ id: s.products.id }).from(s.products).where(eq(s.products.slug, p.slug)).limit(1);
    const productId = row!.id;
    const variantIds: string[] = [];
    for (const [i, v] of variants.entries()) {
      const vid = sid(`variant:${v.sku}`);
      variantIds.push(vid);
      const [existing] = await db.select({ id: s.productVariants.id }).from(s.productVariants).where(eq(s.productVariants.id, vid)).limit(1);
      const vals = { id: vid, productId, name: v.name, weightG: v.weightG, grind: null, priceCop: v.priceCop, compareAtCop: null, stock: v.stock, sku: v.sku, isActive: true, sortOrder: i };
      if (existing) {
        // No pisa el inventario que el equipo ya haya ajustado en el panel.
        const { id: _vid, stock: _stock, ...vupd } = vals;
        await db.update(s.productVariants).set(vupd).where(eq(s.productVariants.id, vid));
      } else {
        await db.insert(s.productVariants).values(vals);
      }
    }
    await db.update(s.productVariants).set({ isActive: false }).where(and(eq(s.productVariants.productId, productId), notInArray(s.productVariants.id, variantIds)));
    log(`✓ ${p.name} (${variants.length} variante${variants.length > 1 ? 's' : ''})`);
  }

  // El producto de ejemplo «prensa-francesa» de la semilla sigue desactivado; la real es prensa-francesa-350-ml.
  const coffees = await db.select({ slug: s.products.slug, gallery: s.products.gallery }).from(s.products).where(inArray(s.products.slug, Object.keys(coffeePhotos)));
  for (const c of coffees) {
    const fresh = coffeePhotos[c.slug]!.map(img);
    const gallery = [...fresh, ...(c.gallery ?? []).filter((u) => !fresh.includes(u))];
    await db.update(s.products).set({ imageUrl: fresh[0], gallery }).where(eq(s.products.slug, c.slug));
    log(`✓ Fotos nuevas: ${c.slug} (${fresh.length})`);
  }

  for (const [sku, weightG] of Object.entries(accessoryWeights)) {
    await db.update(s.productVariants).set({ weightG }).where(eq(s.productVariants.sku, sku));
  }
  log(`✓ Peso de envío en ${Object.keys(accessoryWeights).length} accesorios`);
}

const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  cargarMerch().then(
    () => process.exit(0),
    (e) => {
      console.error(e);
      process.exit(1);
    },
  );
}
