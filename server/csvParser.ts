import type {
  CsvDistributionStrategy,
  Product,
  ProductPricesUsd,
  WarehouseInfo,
  WarehousekeeperProduct,
  WarehousekeeperWarehouse,
} from '../shared/types.ts';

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

function distributeQuantity(
  total: number,
  warehouseIds: string[],
  strategy: CsvDistributionStrategy,
  targetWarehouseId?: string,
): Record<string, number> {
  const result: Record<string, number> = {};
  for (const id of warehouseIds) result[id] = 0;

  const safeTotal = Math.max(0, Math.round(total));
  if (safeTotal === 0 || warehouseIds.length === 0) return result;

  if (warehouseIds.length === 1 || strategy === 'single_warehouse') {
    const target =
      targetWarehouseId && warehouseIds.includes(targetWarehouseId)
        ? targetWarehouseId
        : warehouseIds[0];
    result[target] = safeTotal;
    return result;
  }

  if (strategy === 'equal') {
    const base = Math.floor(safeTotal / warehouseIds.length);
    let remainder = safeTotal % warehouseIds.length;
    for (const id of warehouseIds) {
      result[id] = base + (remainder > 0 ? 1 : 0);
      if (remainder > 0) remainder -= 1;
    }
    return result;
  }

  // Явная стратегия 50% / 30% / 20% (применяется только при выборе пользователем или первичном сиде)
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

export interface CsvParseBundle {
  items: ParsedCsvProduct[];
  hasWarehouseColumns: boolean;
  detectedWarehouses: string[];
}

export interface ParseCatalogCsvOptions {
  distribution?: CsvDistributionStrategy;
  targetWarehouseId?: string;
}

interface ColumnLayout {
  hasHeader: boolean;
  skuCol: number;
  nameCol: number;
  categoryCol: number | null;
  subcategoryCol: number | null;
  stopCol: number;
  partnerCol: number;
  wholesaleCol: number;
  retailCol: number;
  siteCol: number;
  stockCol: number | null;
  transitCol: number | null;
  reserveCol: number | null;
  warehouseCols: Array<{ colIdx: number; warehouseId: string; label: string }>;
  numericIndices: number[];
}

function normHeader(val: string | undefined): string {
  return (val ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function detectColumnLayout(
  firstRow: string[],
  warehouses: WarehouseInfo[],
): ColumnLayout {
  const headers = firstRow.map(normHeader);
  const looksLikeHeader =
    headers.includes('артикул') ||
    headers.includes('sku') ||
    headers.includes('номенклатура');

  if (!looksLikeHeader) {
    return {
      hasHeader: false,
      skuCol: 0,
      nameCol: 1,
      categoryCol: null,
      subcategoryCol: null,
      stopCol: 2,
      partnerCol: 3,
      wholesaleCol: 4,
      retailCol: 5,
      siteCol: 6,
      stockCol: 7,
      transitCol: 8,
      reserveCol: 9,
      warehouseCols: [],
      numericIndices: [2, 3, 4, 5, 6, 7, 8, 9],
    };
  }

  const findCol = (candidates: string[]): number | null => {
    const idx = headers.findIndex((h) => candidates.some((c) => h === c || h.startsWith(c)));
    return idx >= 0 ? idx : null;
  };

  const skuCol = findCol(['артикул', 'sku']) ?? 0;
  const nameCol = findCol(['номенклатура', 'наименование', 'name']) ?? 1;
  const categoryCol = findCol(['категория', 'раздел']);
  const subcategoryCol = findCol(['подкатегория']);
  const stopCol = findCol(['стоп']) ?? 2;
  const partnerCol = findCol(['партнер', 'партнёр']) ?? 3;
  const wholesaleCol = findCol(['опт']) ?? 4;
  const retailCol = findCol(['розница']) ?? 5;
  const siteCol = findCol(['сайт']) ?? 6;
  const stockCol = findCol(['всего склад', 'склад', 'остаток']);
  const transitCol = findCol(['всего транзит', 'транзит']);
  const reserveCol = findCol(['всего резерв', 'резерв']);

  const warehouseCols: Array<{ colIdx: number; warehouseId: string; label: string }> = [];
  const usedCols = new Set<number>();

  for (let colIdx = 0; colIdx < headers.length; colIdx += 1) {
    if (
      colIdx === skuCol ||
      colIdx === nameCol ||
      colIdx === categoryCol ||
      colIdx === subcategoryCol ||
      colIdx === stopCol ||
      colIdx === partnerCol ||
      colIdx === wholesaleCol ||
      colIdx === retailCol ||
      colIdx === siteCol ||
      colIdx === stockCol ||
      colIdx === transitCol ||
      colIdx === reserveCol
    ) {
      continue;
    }

    const h = headers[colIdx];
    if (!h) continue;

    for (const wh of warehouses) {
      const candidates = [
        `${wh.shortName.toLowerCase()} (склад)`,
        `${wh.city.toLowerCase()} (склад)`,
        wh.code.toLowerCase(),
        wh.shortName.toLowerCase(),
        wh.city.toLowerCase(),
        wh.id.toLowerCase(),
      ].filter(Boolean);
      if (candidates.includes(h) && !usedCols.has(colIdx)) {
        usedCols.add(colIdx);
        warehouseCols.push({ colIdx, warehouseId: wh.id, label: wh.shortName });
        break;
      }
    }
  }

  const numericIndices = [
    stopCol,
    partnerCol,
    wholesaleCol,
    retailCol,
    siteCol,
    ...(stockCol !== null ? [stockCol] : []),
    ...(transitCol !== null ? [transitCol] : []),
    ...(reserveCol !== null ? [reserveCol] : []),
    ...warehouseCols.map((w) => w.colIdx),
  ];

  return {
    hasHeader: true,
    skuCol,
    nameCol,
    categoryCol,
    subcategoryCol,
    stopCol,
    partnerCol,
    wholesaleCol,
    retailCol,
    siteCol,
    stockCol,
    transitCol,
    reserveCol,
    warehouseCols,
    numericIndices,
  };
}

export function inspectAndParseCatalogCsv(
  csvText: string,
  warehousesOrIds: WarehouseInfo[] | string[],
  options: ParseCatalogCsvOptions = {},
): CsvParseBundle {
  const warehouses: WarehouseInfo[] =
    warehousesOrIds.length > 0 && typeof warehousesOrIds[0] === 'string'
      ? (warehousesOrIds as string[]).map((id, i) => ({
          id,
          code: id.toUpperCase(),
          city: id,
          shortName: id,
          address: '',
          isActive: true,
          sortOrder: i,
        }))
      : (warehousesOrIds as WarehouseInfo[]);

  const warehouseIds = warehouses.map((w) => w.id);
  const rows = parseCsvRows(csvText);
  if (rows.length === 0 || warehouseIds.length === 0) {
    return { items: [], hasWarehouseColumns: false, detectedWarehouses: [] };
  }

  const layout = detectColumnLayout(rows[0], warehouses);
  const hasWarehouseColumns = layout.warehouseCols.length > 0;
  const detectedWarehouses = layout.warehouseCols.map((w) => w.label);
  const distribution: CsvDistributionStrategy = options.distribution ?? 'single_warehouse';

  const nowIso = new Date().toISOString();
  const parsed: ParsedCsvProduct[] = [];

  let currentCategory = 'Трансиверы';
  let currentSubgroup = '';
  let currentSubcategory = '';
  let consecutiveHeaderRows = 0;

  const startIdx = layout.hasHeader ? 1 : 0;

  for (let idx = startIdx; idx < rows.length; idx += 1) {
    const cols = rows[idx];
    const sku = (cols[layout.skuCol] ?? '').trim();
    const name = (cols[layout.nameCol] ?? '').trim();

    const hasAnyNumeric = layout.numericIndices.some((cIdx) => (cols[cIdx] ?? '').trim().length > 0);

    // Строка-заголовок категории / подгруппы / подкатегории в иерархическом прайсе
    if (!sku && name && !hasAnyNumeric) {
      if (ROOT_CATEGORIES.has(name)) {
        currentCategory = name;
        currentSubgroup = '';
        currentSubcategory = '';
        consecutiveHeaderRows = 1;
      } else if (consecutiveHeaderRows === 1) {
        currentSubgroup = name;
        currentSubcategory = '';
        consecutiveHeaderRows = 2;
      } else if (consecutiveHeaderRows >= 2) {
        currentSubcategory = name;
        consecutiveHeaderRows += 1;
      } else {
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

    const rowCategory =
      layout.categoryCol !== null && (cols[layout.categoryCol] ?? '').trim()
        ? (cols[layout.categoryCol] ?? '').trim()
        : currentCategory;
    const rowSubcategory =
      layout.subcategoryCol !== null && (cols[layout.subcategoryCol] ?? '').trim()
        ? (cols[layout.subcategoryCol] ?? '').trim()
        : currentSubcategory;

    const pricesUsd: ProductPricesUsd = {
      stop: parseRuNumber(cols[layout.stopCol]),
      partner: parseRuNumber(cols[layout.partnerCol]),
      wholesale: parseRuNumber(cols[layout.wholesaleCol]),
      retail: parseRuNumber(cols[layout.retailCol]),
      site: parseRuNumber(cols[layout.siteCol]),
    };

    const transitTotal = Math.max(
      0,
      Math.round((layout.transitCol !== null ? parseRuNumber(cols[layout.transitCol]) : null) ?? 0),
    );
    const reserveTotal = Math.max(
      0,
      Math.round((layout.reserveCol !== null ? parseRuNumber(cols[layout.reserveCol]) : null) ?? 0),
    );

    let stockTotal = 0;
    let stockByWh: Record<string, number> = {};

    if (hasWarehouseColumns) {
      for (const id of warehouseIds) stockByWh[id] = 0;
      for (const wc of layout.warehouseCols) {
        const val = Math.max(0, Math.round(parseRuNumber(cols[wc.colIdx]) ?? 0));
        stockByWh[wc.warehouseId] = val;
        stockTotal += val;
      }
    } else {
      stockTotal = Math.max(
        0,
        Math.round((layout.stockCol !== null ? parseRuNumber(cols[layout.stockCol]) : null) ?? 0),
      );
      stockByWh = distributeQuantity(
        stockTotal,
        warehouseIds,
        distribution,
        options.targetWarehouseId,
      );
    }

    // Для транзита и резерва: при отсутствии по-складской детализации используем целевой склад (или первый с наибольшим остатком)
    let fallbackTarget =
      options.targetWarehouseId && warehouseIds.includes(options.targetWarehouseId)
        ? options.targetWarehouseId
        : warehouseIds[0];
    if (hasWarehouseColumns) {
      let bestWh = warehouseIds[0];
      let bestVal = -1;
      for (const id of warehouseIds) {
        if ((stockByWh[id] ?? 0) > bestVal) {
          bestVal = stockByWh[id] ?? 0;
          bestWh = id;
        }
      }
      fallbackTarget = bestWh;
    }

    const transitSplit = distributeQuantity(
      transitTotal,
      warehouseIds,
      hasWarehouseColumns ? 'single_warehouse' : distribution,
      fallbackTarget,
    );
    const reserveSplit = distributeQuantity(
      reserveTotal,
      warehouseIds,
      hasWarehouseColumns ? 'single_warehouse' : distribution,
      fallbackTarget,
    );

    const safeSku = sku || `ITEM-${idx + 1}`;
    const id = `prd-${idx + 1}-${safeSku.replace(/[^a-zA-Z0-9_-]/g, '_').toLowerCase()}`;

    const warehouseBuckets: Product['warehouses'] = {};
    for (const whId of warehouseIds) {
      warehouseBuckets[whId] = {
        stock: stockByWh[whId] ?? 0,
        transit: transitSplit[whId] ?? 0,
        reserve: reserveSplit[whId] ?? 0,
      };
    }

    parsed.push({
      product: {
        id,
        sku: safeSku,
        name: name || safeSku,
        category: rowCategory,
        subgroup: layout.categoryCol !== null ? '' : currentSubgroup,
        subcategory: rowSubcategory,
        pricesUsd,
        minStock: 0,
        warehouses: warehouseBuckets,
        updatedAt: nowIso,
      },
      initialStockTotal: stockTotal,
      initialTransitTotal: transitTotal,
      initialReserveTotal: reserveTotal,
    });
  }

  return {
    items: parsed,
    hasWarehouseColumns,
    detectedWarehouses,
  };
}

export function validateWarehouseStockColumns(
  csvText: string,
  warehouses: WarehouseInfo[],
): string[] {
  const rows = parseCsvRows(csvText);
  if (rows.length < 2) return ['Файл должен содержать строку заголовков и хотя бы одну товарную позицию.'];
  const layout = detectColumnLayout(rows[0], warehouses);
  const errors: string[] = [];
  const mappedIds = new Set(layout.warehouseCols.map((column) => column.warehouseId));
  if (mappedIds.size !== layout.warehouseCols.length) {
    errors.push('В файле обнаружены повторяющиеся колонки одного и того же склада.');
  }

  for (const warehouse of warehouses) {
    if (!mappedIds.has(warehouse.id)) {
      errors.push(`В файле отсутствует обязательная колонка остатков для склада «${warehouse.city}» (${warehouse.shortName}).`);
    }
  }
  if (errors.length > 0) return errors;

  let productRows = 0;
  for (let rowIndex = 1; rowIndex < rows.length; rowIndex += 1) {
    const row = rows[rowIndex];
    const sku = (row[layout.skuCol] ?? '').trim();
    const name = (row[layout.nameCol] ?? '').trim();
    if (!sku && !name) continue;
    const isSectionRow = !sku && name && row.every((cell, columnIndex) => columnIndex === layout.nameCol || !cell.trim());
    if (isSectionRow) continue;
    if (!sku) {
      errors.push(`Строка ${rowIndex + 1}: не указан артикул.`);
      continue;
    }
    if (!name) {
      errors.push(`Строка ${rowIndex + 1}: не указано наименование товара.`);
      continue;
    }
    productRows += 1;
    for (const column of layout.warehouseCols) {
      const raw = (row[column.colIdx] ?? '').trim();
      const quantity = parseRuNumber(raw);
      if (!raw || quantity === null || !Number.isInteger(quantity) || quantity < 0) {
        errors.push(`Строка ${rowIndex + 1}: укажите целое неотрицательное количество для склада «${column.label}» (0, если товара нет).`);
      }
    }
  }
  if (productRows === 0) errors.push('В файле не найдено ни одной товарной позиции.');
  return errors.slice(0, 20);
}

export function parseCatalogCsv(
  csvText: string,
  warehousesOrIds: WarehouseInfo[] | string[],
  options: ParseCatalogCsvOptions = {},
): ParsedCsvProduct[] {
  return inspectAndParseCatalogCsv(csvText, warehousesOrIds, options).items;
}

function formatRuNumber(val: number | null): string {
  if (val === null || !Number.isFinite(val)) return '';
  return val.toFixed(2).replace('.', ',');
}

function escapeCsvCell(value: string): string {
  const safe = /^[\s]*[=+@\- \t\r]/.test(value) ? "'" + value : value;
  if (safe.includes(',') || safe.includes('"') || safe.includes('\n') || safe.includes('\r')) {
    return '"' + safe.replace(/"/g, '""') + '"';
  }
  return safe;
}

export function* iterateCatalogCsvLines(products: Product[], warehouses: WarehouseInfo[]): Iterable<string> {
  const header = [
    'Артикул', 'Номенклатура', 'Категория', 'Подкатегория',
    'Стоп $', 'Партнер $', 'Опт $', 'Розница $', 'Сайт $',
    ...warehouses.map((w) => w.shortName + ' (Склад)'),
    'Всего Склад', 'Всего Транзит', 'Всего Резерв',
  ];
  yield header.map(escapeCsvCell).join(',');
  for (const p of products) {
    let totalStock = 0, totalTransit = 0, totalReserve = 0;
    for (const warehouse of warehouses) {
      const bucket = p.warehouses[warehouse.id];
      if (!bucket) continue;
      totalStock += bucket.stock;
      totalTransit += bucket.transit;
      totalReserve += bucket.reserve;
    }
    const row = [
      p.sku, p.name, p.category, p.subcategory,
      formatRuNumber(p.pricesUsd.stop), formatRuNumber(p.pricesUsd.partner),
      formatRuNumber(p.pricesUsd.wholesale), formatRuNumber(p.pricesUsd.retail),
      formatRuNumber(p.pricesUsd.site),
      ...warehouses.map((w) => String(p.warehouses[w.id]?.stock ?? 0)),
      String(totalStock), String(totalTransit), String(totalReserve),
    ];
    yield row.map(escapeCsvCell).join(',');
  }
}

export function serializeCatalogCsv(products: Product[], warehouses: WarehouseInfo[]): string {
  return '\uFEFF' + Array.from(iterateCatalogCsvLines(products, warehouses)).join('\r\n');
}

export function* iterateWarehousekeeperCsvLines(
  products: WarehousekeeperProduct[],
  warehouses: WarehousekeeperWarehouse[],
): Iterable<string> {
  const columns = [
    'Артикул', 'Номенклатура', 'Категория', 'Подкатегория', 'Минимальный остаток',
    ...warehouses.flatMap((w) => [w.shortName + ' (Склад)', w.shortName + ' (Транзит)', w.shortName + ' (Резерв)']),
    'Всего Склад', 'Всего Транзит', 'Всего Резерв',
  ];
  yield columns.map(escapeCsvCell).join(',');
  for (const product of products) {
    let stock = 0, transit = 0, reserve = 0;
    const buckets = warehouses.flatMap((warehouse) => {
      const bucket = product.warehouses[warehouse.id] ?? { stock: 0, transit: 0, reserve: 0 };
      stock += bucket.stock; transit += bucket.transit; reserve += bucket.reserve;
      return [String(bucket.stock), String(bucket.transit), String(bucket.reserve)];
    });
    const row = [
      product.sku, product.name, product.category, product.subcategory,
      String(product.minStock), ...buckets, String(stock), String(transit), String(reserve),
    ];
    yield row.map(escapeCsvCell).join(',');
  }
}

export function serializeWarehousekeeperCsv(
  products: WarehousekeeperProduct[],
  warehouses: WarehousekeeperWarehouse[],
): string {
  return '\uFEFF' + Array.from(iterateWarehousekeeperCsvLines(products, warehouses)).join('\r\n');
}
