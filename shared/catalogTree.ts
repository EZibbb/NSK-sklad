import type { Product, WarehouseId } from './types.ts';

export type CatalogWarehouseFilter = 'all' | WarehouseId;

export interface CatalogTreeStats {
  count: number;
  byWarehouse: Record<string, number>;
  stock: number;
  transit: number;
  reserve: number;
}

export interface CatalogLevel3Node {
  key: string;
  label: string;
  products: Product[];
  stats: CatalogTreeStats;
}

export interface CatalogLevel2Node {
  key: string;
  label: string;
  subcategories: CatalogLevel3Node[];
  directProducts: Product[];
  stats: CatalogTreeStats;
}

export interface CatalogCategoryNode {
  key: string;
  label: string;
  subgroups: CatalogLevel2Node[];
  directProducts: Product[];
  stats: CatalogTreeStats;
}

function emptyStats(): CatalogTreeStats {
  return { count: 0, byWarehouse: {}, stock: 0, transit: 0, reserve: 0 };
}

function addProductToStats(stats: CatalogTreeStats, p: Product, wh: CatalogWarehouseFilter): void {
  stats.count += 1;
  if (wh === 'all') {
    for (const [whId, b] of Object.entries(p.warehouses)) {
      stats.byWarehouse[whId] = (stats.byWarehouse[whId] ?? 0) + b.stock;
      stats.stock += b.stock;
      stats.transit += b.transit;
      stats.reserve += b.reserve;
    }
  } else {
    const b = p.warehouses[wh] ?? { stock: 0, transit: 0, reserve: 0 };
    stats.byWarehouse[wh] = (stats.byWarehouse[wh] ?? 0) + b.stock;
    stats.stock += b.stock;
    stats.transit += b.transit;
    stats.reserve += b.reserve;
  }
}

/**
 * Deterministic O(N) catalog tree builder (AC-CR-PRD-010).
 * Preserves the exact source order of categories, subcategories, subgroups, and products
 * using keyed Maps without linear `.find()` scans.
 */
export function buildCatalogTree(
  products: readonly Product[],
  warehouseFilter: CatalogWarehouseFilter = 'all',
): CatalogCategoryNode[] {
  const catList: CatalogCategoryNode[] = [];
  const catMap = new Map<string, CatalogCategoryNode>();
  const level2Map = new Map<string, CatalogLevel2Node>();
  const level3Map = new Map<string, CatalogLevel3Node>();

  for (const p of products) {
    const catLabel = p.category || 'Без категории';
    const catKey = `cat:${catLabel}`;
    let catNode = catMap.get(catKey);
    if (!catNode) {
      catNode = {
        key: catKey,
        label: catLabel,
        subgroups: [],
        directProducts: [],
        stats: emptyStats(),
      };
      catMap.set(catKey, catNode);
      catList.push(catNode);
    }
    addProductToStats(catNode.stats, p, warehouseFilter);

    const scLabel = (p.subcategory ?? '').trim();
    const sgLabel = (p.subgroup ?? '').trim();

    if (!scLabel && !sgLabel) {
      catNode.directProducts.push(p);
      continue;
    }

    // Controlled taxonomy order: category -> subcategory -> subgroup (fallback to subgroup if legacy row lacks subcategory)
    const level2Label = scLabel || sgLabel;
    const level2Key = `sg:${catLabel}::${level2Label}`;
    let level2Node = level2Map.get(level2Key);
    if (!level2Node) {
      level2Node = {
        key: level2Key,
        label: level2Label,
        subcategories: [],
        directProducts: [],
        stats: emptyStats(),
      };
      level2Map.set(level2Key, level2Node);
      catNode.subgroups.push(level2Node);
    }
    addProductToStats(level2Node.stats, p, warehouseFilter);

    if (scLabel && sgLabel) {
      const level3Key = `sc:${catLabel}::${scLabel}::${sgLabel}`;
      let level3Node = level3Map.get(level3Key);
      if (!level3Node) {
        level3Node = {
          key: level3Key,
          label: sgLabel,
          products: [],
          stats: emptyStats(),
        };
        level3Map.set(level3Key, level3Node);
        level2Node.subcategories.push(level3Node);
      }
      addProductToStats(level3Node.stats, p, warehouseFilter);
      level3Node.products.push(p);
    } else {
      level2Node.directProducts.push(p);
    }
  }

  return catList;
}
