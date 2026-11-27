import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {
  ROLE_DEFINITIONS,
  type PriceTierKey,
  type RoleId,
  type RolePermissions,
  type WarehouseId,
} from './shared/types.ts';
import { serializeCatalogCsv } from './server/csvParser.ts';
import {
  HttpError,
  createAuthToken,
  isAdminPasscodeRequired,
  verifyAuthToken,
  warehouseStore,
} from './server/store.ts';

interface AuthenticatedRequest extends Request {
  auth?: {
    role: RoleId;
    userName: string;
    permissions: RolePermissions;
  };
}

const VALID_ROLES = new Set<RoleId>(['manager', 'storekeeper', 'admin']);
const VALID_TIERS = new Set<PriceTierKey>(['stop', 'partner', 'wholesale', 'retail', 'site']);

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7).trim() : undefined;
  const session = verifyAuthToken(token);
  if (!session) {
    res.status(401).json({ error: 'Требуется авторизация сессии' });
    return;
  }
  req.auth = {
    role: session.role,
    userName: session.userName,
    permissions: ROLE_DEFINITIONS[session.role].permissions,
  };
  next();
}

function requirePermission(perm: keyof RolePermissions) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.auth) {
      res.status(401).json({ error: 'Требуется авторизация сессии' });
      return;
    }
    if (!req.auth.permissions[perm]) {
      res.status(403).json({
        error: `Недостаточно прав для роли «${ROLE_DEFINITIONS[req.auth.role].title}»`,
      });
      return;
    }
    next();
  };
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  // Initial FX sync on startup (non-blocking if offline)
  warehouseStore.syncFxRate(false).catch(() => undefined);

  // Auth: issue role-bound Bearer session token
  app.post('/api/auth/session', (req: Request, res: Response) => {
    const body = req.body as {
      memberId?: string;
      role?: string;
      userName?: string;
      passcode?: string;
    };

    if (body?.role !== undefined && !VALID_ROLES.has(body.role as RoleId)) {
      res.status(400).json({ error: 'Неизвестная роль' });
      return;
    }

    const authResult = warehouseStore.authenticateMember({
      memberId: body?.memberId,
      role: (body?.role as RoleId | undefined) ?? 'manager',
      userName: body?.userName,
      passcode: body?.passcode,
    });

    const def = ROLE_DEFINITIONS[authResult.role];
    const token = createAuthToken(authResult.role, authResult.userName);
    res.json({
      token,
      memberId: authResult.memberId,
      role: authResult.role,
      userName: authResult.userName,
      permissions: def.permissions,
      adminPasscodeRequired: isAdminPasscodeRequired(),
    });
  });

  // Team members list & management
  app.get('/api/team', requireAuth, (_req: AuthenticatedRequest, res: Response) => {
    res.json(warehouseStore.getTeamMembers());
  });

  app.post(
    '/api/team',
    requireAuth,
    requirePermission('canEditProducts'),
    (req: AuthenticatedRequest, res: Response) => {
      const body = req.body as { name?: string; role?: string; title?: string; pin?: string };
      const role = (body?.role ?? 'manager') as RoleId;
      if (!VALID_ROLES.has(role)) {
        res.status(400).json({ error: 'Неизвестная роль' });
        return;
      }
      const created = warehouseStore.addTeamMember({
        name: String(body?.name ?? ''),
        role,
        title: String(body?.title ?? ''),
        pin: typeof body?.pin === 'string' ? body.pin : undefined,
      });
      res.status(201).json(created);
    },
  );

  app.delete(
    '/api/team/:id',
    requireAuth,
    requirePermission('canEditProducts'),
    (req: AuthenticatedRequest, res: Response) => {
      warehouseStore.removeTeamMember(String(req.params.id ?? ''));
      res.json({ ok: true });
    },
  );

  // Read state snapshot
  app.get('/api/state', requireAuth, async (_req: AuthenticatedRequest, res: Response) => {
    await warehouseStore.syncFxRate(false);
    res.json(warehouseStore.getSnapshot());
  });

  // Warehouses directory (dynamic since stage 2)
  app.get('/api/warehouses', requireAuth, (_req: AuthenticatedRequest, res: Response) => {
    res.json(warehouseStore.listWarehouses());
  });

  app.post(
    '/api/warehouses',
    requireAuth,
    requirePermission('canManageWarehouses'),
    (req: AuthenticatedRequest, res: Response) => {
      const body = req.body as { code?: string; city?: string; shortName?: string; address?: string };
      const created = warehouseStore.createWarehouse({
        code: String(body?.code ?? ''),
        city: String(body?.city ?? ''),
        shortName: typeof body?.shortName === 'string' ? body.shortName : undefined,
        address: typeof body?.address === 'string' ? body.address : undefined,
        actorName: req.auth!.userName,
        actorRole: req.auth!.role,
      });
      res.status(201).json(created);
    },
  );

  app.patch(
    '/api/warehouses/:id',
    requireAuth,
    requirePermission('canManageWarehouses'),
    (req: AuthenticatedRequest, res: Response) => {
      const body = req.body as {
        code?: string;
        city?: string;
        shortName?: string;
        address?: string;
        sortOrder?: number;
      };
      const updated = warehouseStore.updateWarehouse({
        warehouseId: String(req.params.id ?? ''),
        code: body?.code,
        city: body?.city,
        shortName: body?.shortName,
        address: body?.address,
        sortOrder: body?.sortOrder !== undefined ? Number(body.sortOrder) : undefined,
        actorName: req.auth!.userName,
        actorRole: req.auth!.role,
      });
      res.json(updated);
    },
  );

  app.post(
    '/api/warehouses/:id/archive',
    requireAuth,
    requirePermission('canManageWarehouses'),
    (req: AuthenticatedRequest, res: Response) => {
      const updated = warehouseStore.archiveWarehouse({
        warehouseId: String(req.params.id ?? ''),
        actorName: req.auth!.userName,
        actorRole: req.auth!.role,
      });
      res.json(updated);
    },
  );

  app.post(
    '/api/warehouses/:id/restore',
    requireAuth,
    requirePermission('canManageWarehouses'),
    (req: AuthenticatedRequest, res: Response) => {
      const updated = warehouseStore.restoreWarehouse({
        warehouseId: String(req.params.id ?? ''),
        actorName: req.auth!.userName,
        actorRole: req.auth!.role,
      });
      res.json(updated);
    },
  );

  // Live FX rate endpoint (CBR / ExchangeRate API)
  app.get('/api/fx-rate', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const force = req.query.refresh === '1' || req.query.refresh === 'true';
    const fx = await warehouseStore.syncFxRate(force);
    res.json(fx);
  });

  app.patch(
    '/api/fx-rate',
    requireAuth,
    requirePermission('canManageFx'),
    (req: AuthenticatedRequest, res: Response) => {
      const body = req.body as { manualOverride?: number | null; markupPercent?: number };
      const manualOverride =
        body.manualOverride === null || body.manualOverride === undefined
          ? null
          : Number(body.manualOverride);
      if (manualOverride !== null && (!Number.isFinite(manualOverride) || manualOverride <= 0)) {
        res.status(400).json({ error: 'Некорректное значение курса' });
        return;
      }
      const markupPercent = Number(body.markupPercent ?? 0);
      if (!Number.isFinite(markupPercent) || markupPercent < -50 || markupPercent > 200) {
        res.status(400).json({ error: 'Наценка должна быть от -50% до +200%' });
        return;
      }
      const fx = warehouseStore.updateFxSettings({ manualOverride, markupPercent });
      res.json(fx);
    },
  );

  // Reservations (Manager+)
  app.post(
    '/api/reserves',
    requireAuth,
    requirePermission('canReserve'),
    (req: AuthenticatedRequest, res: Response) => {
      const body = req.body as {
        productId?: string;
        warehouseId?: WarehouseId;
        quantity?: number;
        clientName?: string;
        priceTier?: PriceTierKey;
        comment?: string;
      };

      if (!body.productId || !body.warehouseId) {
        res.status(400).json({ error: 'Укажите позицию и склад' });
        return;
      }
      const priceTier = body.priceTier && VALID_TIERS.has(body.priceTier) ? body.priceTier : 'wholesale';

      const created = warehouseStore.createReserve({
        productId: body.productId,
        warehouseId: body.warehouseId,
        quantity: Number(body.quantity),
        clientName: String(body.clientName ?? ''),
        priceTier,
        comment: String(body.comment ?? ''),
        actorName: req.auth!.userName,
        actorRole: req.auth!.role,
      });

      res.status(201).json(created);
    },
  );

  app.post(
    '/api/reserves/:id/release',
    requireAuth,
    requirePermission('canReserve'),
    (req: AuthenticatedRequest, res: Response) => {
      const id = String(req.params.id ?? '');
      const updated = warehouseStore.releaseReserve({
        reservationId: id,
        actorName: req.auth!.userName,
        actorRole: req.auth!.role,
      });
      res.json(updated);
    },
  );

  app.post(
    '/api/reserves/:id/fulfill',
    requireAuth,
    requirePermission('canFulfillReserve'),
    (req: AuthenticatedRequest, res: Response) => {
      const id = String(req.params.id ?? '');
      const updated = warehouseStore.fulfillReserve({
        reservationId: id,
        actorName: req.auth!.userName,
        actorRole: req.auth!.role,
      });
      res.json(updated);
    },
  );

  // Inter-warehouse transfers (Storekeeper+)
  app.post(
    '/api/transfers',
    requireAuth,
    requirePermission('canTransfer'),
    (req: AuthenticatedRequest, res: Response) => {
      const body = req.body as {
        productId?: string;
        fromWarehouse?: WarehouseId;
        toWarehouse?: WarehouseId;
        quantity?: number;
        comment?: string;
        instantReceive?: boolean;
      };

      if (!body.productId || !body.fromWarehouse || !body.toWarehouse) {
        res.status(400).json({ error: 'Укажите позицию, склад отправления и склад назначения' });
        return;
      }

      const order = warehouseStore.createTransfer({
        productId: body.productId,
        fromWarehouse: body.fromWarehouse,
        toWarehouse: body.toWarehouse,
        quantity: Number(body.quantity),
        comment: String(body.comment ?? ''),
        instantReceive: Boolean(body.instantReceive),
        actorName: req.auth!.userName,
        actorRole: req.auth!.role,
      });

      res.status(201).json(order);
    },
  );

  app.post(
    '/api/transfers/:id/receive',
    requireAuth,
    requirePermission('canTransfer'),
    (req: AuthenticatedRequest, res: Response) => {
      const id = String(req.params.id ?? '');
      const updated = warehouseStore.receiveTransfer({
        transferId: id,
        actorName: req.auth!.userName,
        actorRole: req.auth!.role,
      });
      res.json(updated);
    },
  );

  app.post(
    '/api/transfers/:id/cancel',
    requireAuth,
    requirePermission('canTransfer'),
    (req: AuthenticatedRequest, res: Response) => {
      const id = String(req.params.id ?? '');
      const updated = warehouseStore.cancelTransfer({
        transferId: id,
        actorName: req.auth!.userName,
        actorRole: req.auth!.role,
      });
      res.json(updated);
    },
  );

  // Stock adjustments (Storekeeper+)
  app.post(
    '/api/stock/adjust',
    requireAuth,
    requirePermission('canAdjustStock'),
    (req: AuthenticatedRequest, res: Response) => {
      const body = req.body as {
        productId?: string;
        warehouseId?: WarehouseId;
        mode?: 'in' | 'out';
        quantity?: number;
        comment?: string;
      };

      if (
        !body.productId ||
        !body.warehouseId ||
        (body.mode !== 'in' && body.mode !== 'out')
      ) {
        res.status(400).json({ error: 'Неверные параметры корректировки остатка' });
        return;
      }

      const updated = warehouseStore.adjustStock({
        productId: body.productId,
        warehouseId: body.warehouseId,
        mode: body.mode,
        quantity: Number(body.quantity),
        comment: String(body.comment ?? ''),
        actorName: req.auth!.userName,
        actorRole: req.auth!.role,
      });

      res.json(updated);
    },
  );

  // Products & Prices (Admin)
  app.post(
    '/api/products',
    requireAuth,
    requirePermission('canEditProducts'),
    (req: AuthenticatedRequest, res: Response) => {
      const body = req.body as {
        sku?: string;
        name?: string;
        category?: string;
        subgroup?: string;
        subcategory?: string;
        pricesUsd?: {
          stop?: number | null;
          partner?: number | null;
          wholesale?: number | null;
          retail?: number | null;
          site?: number | null;
        };
        initialStock?: Record<WarehouseId, number>;
      };

      const created = warehouseStore.createProduct({
        sku: String(body.sku ?? ''),
        name: String(body.name ?? ''),
        category: String(body.category ?? 'Трансиверы'),
        subgroup: String(body.subgroup ?? ''),
        subcategory: String(body.subcategory ?? ''),
        pricesUsd: {
          stop: body.pricesUsd?.stop ?? null,
          partner: body.pricesUsd?.partner ?? null,
          wholesale: body.pricesUsd?.wholesale ?? null,
          retail: body.pricesUsd?.retail ?? null,
          site: body.pricesUsd?.site ?? null,
        },
        // Начальные остатки по произвольному набору складов — стор сам
        // разложит по активным складам из БД, лишние ключи игнорируются
        initialStock: (body.initialStock ?? {}) as Record<WarehouseId, number>,
        actorName: req.auth!.userName,
        actorRole: req.auth!.role,
      });

      res.status(201).json(created);
    },
  );

  app.patch(
    '/api/products/:id',
    requireAuth,
    requirePermission('canEditPrices'),
    (req: AuthenticatedRequest, res: Response) => {
      const id = String(req.params.id ?? '');
      const body = req.body as {
        sku?: string;
        name?: string;
        category?: string;
        subgroup?: string;
        subcategory?: string;
        pricesUsd?: {
          stop?: number | null;
          partner?: number | null;
          wholesale?: number | null;
          retail?: number | null;
          site?: number | null;
        };
      };

      const updated = warehouseStore.updateProduct({
        productId: id,
        sku: body.sku,
        name: body.name,
        category: body.category,
        subgroup: body.subgroup,
        subcategory: body.subcategory,
        pricesUsd: body.pricesUsd
          ? {
              stop: body.pricesUsd.stop ?? null,
              partner: body.pricesUsd.partner ?? null,
              wholesale: body.pricesUsd.wholesale ?? null,
              retail: body.pricesUsd.retail ?? null,
              site: body.pricesUsd.site ?? null,
            }
          : undefined,
        actorName: req.auth!.userName,
        actorRole: req.auth!.role,
      });

      res.json(updated);
    },
  );

  // CSV Export & Import
  app.get('/api/csv/export', requireAuth, (_req: AuthenticatedRequest, res: Response) => {
    const activeWarehouses = warehouseStore.listWarehouses().filter((w) => w.isActive);
    const csv = serializeCatalogCsv(warehouseStore.getProducts(), activeWarehouses);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="opticstock-export.csv"');
    res.send(csv);
  });

  app.post(
    '/api/csv/import',
    requireAuth,
    requirePermission('canImportCsv'),
    (req: AuthenticatedRequest, res: Response) => {
      const body = req.body as { csvText?: string; mode?: 'update_prices' | 'replace_all' };
      if (!body.csvText || typeof body.csvText !== 'string') {
        res.status(400).json({ error: 'Передайте содержимое CSV файла' });
        return;
      }

      const mode = body.mode === 'replace_all' ? 'replace_all' : 'update_prices';
      const result = warehouseStore.importCsv({
        csvText: body.csvText,
        mode,
        actorName: req.auth!.userName,
        actorRole: req.auth!.role,
      });
      res.json(result);
    },
  );

  // Error handler
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof HttpError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    console.error('Unhandled API error:', err);
    res.status(500).json({ error: 'Внутренняя ошибка сервера' });
  });

  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.resolve('dist'));
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve('dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`OpticStock server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start OpticStock server:', err);
  process.exit(1);
});
