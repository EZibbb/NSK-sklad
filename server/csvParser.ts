import type { Product, ProductPricesUsd, WarehouseInfo } from '../shared/types.ts';

const ROOT_CATEGORIES = new Set([
  'Трансиверы',
  'AOC',
  'CWDM',
  'DAC/ACC/AEC (10/25/40/56/100/200/400G/800G)',
  'DWDM',
  'INDUSTRIAL -45 +85C',
  'PON',
  'QSFP-DD 400G/800/1,6Т',
  'QSFP+ 40G',
  'QSFP28 100G',
  'Q56-200G',
  'RJ45',
  'SFP 32G Fibre channel',
  'SFP+',
  'SFP+16G Fibre channel',
  'SFP28 25G',
]);

export function parseCsvRows(csvText: string): string[][] {
  const clean = csvText.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows;
}

export function parseRuNumber(raw: string | undefined): number | null {
  if (!raw) return null;
  const trimmed = raw.replace(/[\s\u00A0\u202F]/g, '').replace(',', '.').trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}

// Эвристическое распределение суммарного остатка из прайс-листа по складам.
// CSV содержит только итоги — раскладываем их по активным складам:
// первый склад получает остаток после вычета долей остальных (50%/30%/20%...).
function splitQuantityAcrossWarehouses(total: number, warehouseIds: string[]): Record<string, number> {
  const result: Record<string, number> = {};
  for (const id of warehouseIds) result[id] = 0;

  const safeTotal = Math.max(0, Math.round(total));
  if (safeTotal === 0 || warehouseIds.length === 0) return result;
  if (warehouseIds.length === 1) {
    result[warehouseIds[0]] = safeTotal;
    return result;
  }
  if (safeTotal === 1) {
    result[warehouseIds[0]] = 1;
    return result;
  }
  if (safeTotal === 2) {
    result[warehouseIds[0]] = 1;
    result[warehouseIds[1]] = 1;
    return result;
  }

  const second = warehouseIds[1];
  const third = warehouseIds[2];
  if (safeTotal < 10) {
    if (second) result[second] = Math.max(1, Math.floor(safeTotal * 0.25));
    if (third) result[third] = Math.max(1, Math.floor(safeTotal * 0.2));
  } else {
    if (second) result[second] = Math.floor(safeTotal * 0.3);
    if (third) result[third] = Math.floor(safeTotal * 0.2);
  }
  const distributed = Object.values(result).reduce((acc, v) => acc + v, 0);
  result[warehouseIds[0]] = safeTotal - distributed;
  return result;
}

export interface ParsedCsvProduct {
  product: Product;
  initialStockTotal: number;
  initialTransitTotal: number;
  initialReserveTotal: number;
}

export function parseCatalogCsv(csvText: string, warehouseIds: string[]): ParsedCsvProduct[] {
  const rows = parseCsvRows(csvText);
  if (rows.length === 0 || warehouseIds.length === 0) return [];

  const nowIso = new Date().toISOString();
  const parsed: ParsedCsvProduct[] = [];

  let currentCategory = 'Трансиверы';
  let currentSubgroup = '';
  let currentSubcategory = '';
  let consecutiveHeaderRows = 0;

  for (let idx = 0; idx < rows.length; idx += 1) {
    const cols = rows[idx];
    const sku = (cols[0] ?? '').trim();
    const name = (cols[1] ?? '').trim();

    if (idx === 0 && (sku === 'Артикул' || name === 'Номенклатура')) {
      continue;
    }

    const hasAnyNumeric = cols.slice(2, 10).some((v) => (v ?? '').trim().length > 0);

    // Category / Subgroup / Subcategory header row
    if (!sku && name && !hasAnyNumeric) {
      if (ROOT_CATEGORIES.has(name)) {
        currentCategory = name;
        currentSubgroup = '';
        currentSubcategory = '';
        consecutiveHeaderRows = 1;
      } else if (consecutiveHeaderRows === 1) {
        // Direct child of a Root Category (Level 2)
        currentSubgroup = name;
        currentSubcategory = '';
        consecutiveHeaderRows = 2;
      } else if (consecutiveHeaderRows >= 2) {
        // Level 3 inside Level 2 (e.g., 1,25G -> Двухволоконные 1,25)
        currentSubcategory = name;
        consecutiveHeaderRows += 1;
      } else {
        // After products, new sibling header under same category or subgroup
        if (currentCategory === 'Трансиверы' && (name.includes('1,25') || name.includes('1.25'))) {
          currentSubgroup = '1,25G';
          currentSubcategory = name;
        } else {
          currentSubgroup = name;
          currentSubcategory = '';
        }
        consecutiveHeaderRows = 1;
      }
      continue;
    }

    if (!sku && !name) {
      continue;
    }

    consecutiveHeaderRows = 0;

    const pricesUsd: ProductPricesUsd = {
      stop: parseRuNumber(cols[2]),
      partner: parseRuNumber(cols[3]),
      wholesale: parseRuNumber(cols[4]),
      retail: parseRuNumber(cols[5]),
      site: parseRuNumber(cols[6]),
    };

    const stockTotal = Math.max(0, Math.round(parseRuNumber(cols[7]) ?? 0));
    const transitTotal = Math.max(0, Math.round(parseRuNumber(cols[8]) ?? 0));
    const reserveTotal = Math.max(0, Math.round(parseRuNumber(cols[9]) ?? 0));

    const stockSplit = splitQuantityAcrossWarehouses(stockTotal, warehouseIds);
    const transitSplit = splitQuantityAcrossWarehouses(transitTotal, warehouseIds);
    const reserveSplit = splitQuantityAcrossWarehouses(reserveTotal, warehouseIds);

    const safeSku = sku || `ITEM-${idx + 1}`;
    const id = `prd-${idx + 1}-${safeSku.replace(/[^a-zA-Z0-9_-]/g, '_').toLowerCase()}`;

    const warehouseBuckets: Product['warehouses'] = {};
    for (const whId of warehouseIds) {
      warehouseBuckets[whId] = {
        stock: stockSplit[whId] ?? 0,
        transit: transitSplit[whId] ?? 0,
        reserve: reserveSplit[whId] ?? 0,
      };
    }

    parsed.push({
      product: {
        id,
        sku: safeSku,
        name: name || safeSku,
        category: currentCategory,
        subgroup: currentSubgroup,
        subcategory: currentSubcategory,
        pricesUsd,
        warehouses: warehouseBuckets,
        updatedAt: nowIso,
      },
      initialStockTotal: stockTotal,
      initialTransitTotal: transitTotal,
      initialReserveTotal: reserveTotal,
    });
  }

  return parsed;
}

function formatRuNumber(val: number | null): string {
  if (val === null || !Number.isFinite(val)) return '';
  return val.toFixed(2).replace('.', ',');
}

function escapeCsvCell(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function serializeCatalogCsv(products: Product[], warehouses: WarehouseInfo[]): string {
  const header = [
    'Артикул',
    'Номенклатура',
    'Категория',
    'Подкатегория',
    'Стоп $',
    'Партнер $',
    'Опт $',
    'Розница $',
    'Сайт $',
    ...warehouses.map((w) => `${w.shortName} (Склад)`),
    'Всего Склад',
    'Всего Транзит',
    'Всего Резерв',
  ];

  const lines = [header.map(escapeCsvCell).join(',')];

  for (const p of products) {
    let totalStock = 0;
    let totalTransit = 0;
    let totalReserve = 0;
    for (const bucket of Object.values(p.warehouses)) {
      totalStock += bucket.stock;
      totalTransit += bucket.transit;
      totalReserve += bucket.reserve;
    }

    const row = [
      p.sku,
      p.name,
      p.category,
      p.subcategory,
      formatRuNumber(p.pricesUsd.stop),
      formatRuNumber(p.pricesUsd.partner),
      formatRuNumber(p.pricesUsd.wholesale),
      formatRuNumber(p.pricesUsd.retail),
      formatRuNumber(p.pricesUsd.site),
      ...warehouses.map((w) => String(p.warehouses[w.id]?.stock ?? 0)),
      String(totalStock),
      String(totalTransit),
      String(totalReserve),
    ];
    lines.push(row.map(escapeCsvCell).join(','));
  }

  return '\uFEFF' + lines.join('\r\n');
}
