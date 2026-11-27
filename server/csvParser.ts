import type { Product, ProductPricesUsd } from '../shared/types.ts';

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

function splitQuantityAcrossWarehouses(total: number): { msk: number; spb: number; rov: number } {
  const safeTotal = Math.max(0, Math.round(total));
  if (safeTotal === 0) return { msk: 0, spb: 0, rov: 0 };
  if (safeTotal === 1) return { msk: 1, spb: 0, rov: 0 };
  if (safeTotal === 2) return { msk: 1, spb: 1, rov: 0 };
  if (safeTotal < 10) {
    const spb = Math.max(1, Math.floor(safeTotal * 0.25));
    const rov = Math.max(1, Math.floor(safeTotal * 0.2));
    const msk = safeTotal - spb - rov;
    return { msk, spb, rov };
  }
  const spb = Math.floor(safeTotal * 0.3);
  const rov = Math.floor(safeTotal * 0.2);
  const msk = safeTotal - spb - rov;
  return { msk, spb, rov };
}

export interface ParsedCsvProduct {
  product: Product;
  initialStockTotal: number;
  initialTransitTotal: number;
  initialReserveTotal: number;
}

export function parseCatalogCsv(csvText: string): ParsedCsvProduct[] {
  const rows = parseCsvRows(csvText);
  if (rows.length === 0) return [];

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

    const stockSplit = splitQuantityAcrossWarehouses(stockTotal);
    const transitSplit = splitQuantityAcrossWarehouses(transitTotal);
    const reserveSplit = splitQuantityAcrossWarehouses(reserveTotal);

    const safeSku = sku || `ITEM-${idx + 1}`;
    const id = `prd-${idx + 1}-${safeSku.replace(/[^a-zA-Z0-9_-]/g, '_').toLowerCase()}`;

    parsed.push({
      product: {
        id,
        sku: safeSku,
        name: name || safeSku,
        category: currentCategory,
        subgroup: currentSubgroup,
        subcategory: currentSubcategory,
        pricesUsd,
        warehouses: {
          msk: { stock: stockSplit.msk, transit: transitSplit.msk, reserve: reserveSplit.msk },
          spb: { stock: stockSplit.spb, transit: transitSplit.spb, reserve: reserveSplit.spb },
          rov: { stock: stockSplit.rov, transit: transitSplit.rov, reserve: reserveSplit.rov },
        },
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

export function serializeCatalogCsv(products: Product[]): string {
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
    'Москва (Склад)',
    'Питер (Склад)',
    'Ростов (Склад)',
    'Всего Склад',
    'Всего Транзит',
    'Всего Резерв',
  ];

  const lines = [header.map(escapeCsvCell).join(',')];

  for (const p of products) {
    const totalStock = p.warehouses.msk.stock + p.warehouses.spb.stock + p.warehouses.rov.stock;
    const totalTransit = p.warehouses.msk.transit + p.warehouses.spb.transit + p.warehouses.rov.transit;
    const totalReserve = p.warehouses.msk.reserve + p.warehouses.spb.reserve + p.warehouses.rov.reserve;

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
      String(p.warehouses.msk.stock),
      String(p.warehouses.spb.stock),
      String(p.warehouses.rov.stock),
      String(totalStock),
      String(totalTransit),
      String(totalReserve),
    ];
    lines.push(row.map(escapeCsvCell).join(','));
  }

  return '\uFEFF' + lines.join('\r\n');
}
