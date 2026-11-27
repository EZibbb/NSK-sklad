import { useState, type ChangeEvent } from 'react';
import {
  Check,
  Download,
  RefreshCw,
  Trash2,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import {
  ROLE_DEFINITIONS,
  type FxRateInfo,
  type RoleId,
  type RolePermissions,
  type TeamMember,
} from '../../shared/types.ts';
import { formatDateTime } from '../api.ts';

interface SettingsImportViewProps {
  fx: FxRateInfo;
  permissions: RolePermissions;
  currentRole: RoleId;
  teamMembers: TeamMember[];
  onRefreshFx: () => Promise<void>;
  refreshingFx: boolean;
  onUpdateFx: (manualOverride: number | null, markupPercent: number) => Promise<void>;
  onExportCsv: () => Promise<void>;
  onImportCsv: (
    csvText: string,
    mode: 'update_prices' | 'replace_all',
  ) => Promise<{ importedCount: number; updatedCount: number }>;
  onAddTeamMember: (payload: {
    name: string;
    role: RoleId;
    title: string;
    pin?: string;
  }) => Promise<void>;
  onRemoveTeamMember: (memberId: string) => Promise<void>;
}

const PERMISSION_ROWS: Array<{ key: keyof RolePermissions; label: string }> = [
  { key: 'canViewCatalog', label: 'Просмотр каталога, 4 категорий цен (USD/RUB) и остатков 3 складов' },
  { key: 'canReserve', label: 'Постановка позиций в резерв и снятие резерва' },
  { key: 'canFulfillReserve', label: 'Отгрузка резерва (списание со склада)' },
  { key: 'canTransfer', label: 'Перемещения между складами (Москва / Питер / Ростов)' },
  { key: 'canAdjustStock', label: 'Приход и списание остатков на складах' },
  { key: 'canEditPrices', label: 'Редактирование цен (Стоп, Партнер, Опт, Розница, Сайт)' },
  { key: 'canEditProducts', label: 'Добавление и изменение номенклатуры' },
  { key: 'canManageFx', label: 'Ручная корректировка курса USD/RUB и наценки' },
  { key: 'canImportCsv', label: 'Импорт и массовое обновление прайс-листа CSV' },
];

export function SettingsImportView({
  fx,
  permissions,
  currentRole,
  teamMembers,
  onRefreshFx,
  refreshingFx,
  onUpdateFx,
  onExportCsv,
  onImportCsv,
  onAddTeamMember,
  onRemoveTeamMember,
}: SettingsImportViewProps) {
  const [manualOverrideInput, setManualOverrideInput] = useState<string>(
    fx.manualOverride !== null ? String(fx.manualOverride) : '',
  );
  const [markupInput, setMarkupInput] = useState<string>(String(fx.markupPercent));
  const [savingFx, setSavingFx] = useState(false);
  const [fxMessage, setFxMessage] = useState<string | null>(null);

  const [importMode, setImportMode] = useState<'update_prices' | 'replace_all'>('update_prices');
  const [importing, setImporting] = useState(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState<RoleId>('manager');
  const [newTitle, setNewTitle] = useState('');
  const [newPin, setNewPin] = useState('');
  const [teamBusy, setTeamBusy] = useState(false);
  const [teamError, setTeamError] = useState<string | null>(null);

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setTeamBusy(true);
    setTeamError(null);
    try {
      await onAddTeamMember({
        name: newName.trim(),
        role: newRole,
        title: newTitle.trim() || ROLE_DEFINITIONS[newRole].title,
        pin: newPin.trim() || undefined,
      });
      setNewName('');
      setNewTitle('');
      setNewPin('');
    } catch (err) {
      setTeamError(err instanceof Error ? err.message : 'Ошибка добавления сотрудника');
    } finally {
      setTeamBusy(false);
    }
  };

  const handleSaveFx = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingFx(true);
    setFxMessage(null);
    try {
      const overrideVal = manualOverrideInput.trim() ? Number(manualOverrideInput) : null;
      const markupVal = markupInput.trim() ? Number(markupInput) : 0;
      await onUpdateFx(overrideVal, markupVal);
      setFxMessage('Настройки курса сохранены');
    } catch (err) {
      setFxMessage(err instanceof Error ? err.message : 'Ошибка сохранения');
    } finally {
      setSavingFx(false);
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    setImportStatus(null);
    setImportError(null);
    try {
      const text = await file.text();
      const result = await onImportCsv(text, importMode);
      setImportStatus(
        `Файл загружен: обновлено позиций — ${result.updatedCount}, добавлено — ${result.importedCount}.`,
      );
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Ошибка импорта CSV');
    } finally {
      setImporting(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Live FX Rate API Card */}
        <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Курс конвертации USD → RUB
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Автоматическое получение курса через API ЦБ РФ для пересчёта прайса в рубли.
              </p>
            </div>
            <button
              type="button"
              onClick={onRefreshFx}
              disabled={refreshingFx}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshingFx ? 'animate-spin' : ''}`} />
              <span>Обновить с ЦБ РФ</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-4 py-4 border-y border-slate-100">
            <div>
              <div className="text-xs text-slate-500">Рабочий курс</div>
              <div className="text-xl font-semibold font-mono text-slate-900 tabular-nums mt-1">
                {fx.usdToRub.toFixed(2)} ₽
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Базовый (API)</div>
              <div className="text-xl font-semibold font-mono text-slate-700 tabular-nums mt-1">
                {fx.cbrRate.toFixed(2)} ₽
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Источник / Дата</div>
              <div className="text-xs font-medium text-slate-800 mt-1.5 truncate" title={fx.source}>
                {fx.source}
              </div>
              <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                {formatDateTime(fx.updatedAt)}
              </div>
            </div>
          </div>

          <form onSubmit={handleSaveFx} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Ручной курс (необязательно)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  disabled={!permissions.canManageFx}
                  value={manualOverrideInput}
                  onChange={(e) => setManualOverrideInput(e.target.value)}
                  placeholder="Авто по API ЦБ РФ"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg bg-white disabled:bg-slate-50 disabled:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Наценка к курсу (%)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="-50"
                  max="200"
                  disabled={!permissions.canManageFx}
                  value={markupInput}
                  onChange={(e) => setMarkupInput(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg bg-white disabled:bg-slate-50 disabled:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-3">
              {permissions.canManageFx ? (
                <button
                  type="submit"
                  disabled={savingFx}
                  className="px-4 py-2 rounded-lg bg-[#0F4C81] text-white text-xs font-medium hover:bg-[#0c3f6b] disabled:opacity-50 transition-colors"
                >
                  {savingFx ? 'Сохранение...' : 'Сохранить параметры курса'}
                </button>
              ) : (
                <span className="text-xs text-slate-500">
                  Изменение курса вручную доступно только Администратору
                </span>
              )}
              {fxMessage && <span className="text-xs text-emerald-700">{fxMessage}</span>}
            </div>
          </form>
        </section>

        {/* CSV Import / Export Card */}
        <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Импорт и выгрузка CSV прайс-листа
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Поддерживается формат вашей таблицы (Артикул, Номенклатура, Стоп $, Партнер $, Опт $, Розница $, Сайт, Склад, Транзит, Резерв).
              </p>
            </div>
            <button
              type="button"
              onClick={onExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Выгрузить CSV</span>
            </button>
          </div>

          <div className="space-y-4 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-2">
                Режим загрузки CSV
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={!permissions.canImportCsv}
                  onClick={() => setImportMode('update_prices')}
                  className={`p-3 rounded-lg border text-left transition-colors ${
                    importMode === 'update_prices'
                      ? 'border-[#0F4C81] bg-slate-50'
                      : 'border-slate-200 hover:bg-slate-50'
                  } disabled:opacity-50`}
                >
                  <div className="text-xs font-semibold text-slate-900">
                    Обновить цены и добавить новые
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Сохраняет текущие остатки и резервы на складах
                  </div>
                </button>

                <button
                  type="button"
                  disabled={!permissions.canImportCsv}
                  onClick={() => setImportMode('replace_all')}
                  className={`p-3 rounded-lg border text-left transition-colors ${
                    importMode === 'replace_all'
                      ? 'border-[#0F4C81] bg-slate-50'
                      : 'border-slate-200 hover:bg-slate-50'
                  } disabled:opacity-50`}
                >
                  <div className="text-xs font-semibold text-slate-900">
                    Перезагрузить каталог целиком
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Перераспределит остатки из CSV по 3 городам
                  </div>
                </button>
              </div>
            </div>

            {permissions.canImportCsv ? (
              <label className="flex flex-col items-center justify-center gap-2 p-6 rounded-lg border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 cursor-pointer transition-colors">
                <Upload className="w-5 h-5 text-slate-500" />
                <span className="text-xs font-medium text-slate-800">
                  {importing ? 'Импортируется...' : 'Выберите .csv файл для загрузки'}
                </span>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  disabled={importing}
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            ) : (
              <div className="p-4 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-500">
                Импорт CSV прайс-листа доступен только Администратору. Выгрузка актуальных остатков доступна всем ролям.
              </div>
            )}

            {importStatus && (
              <div className="text-xs text-emerald-700 font-medium">{importStatus}</div>
            )}
            {importError && (
              <div className="text-xs text-red-700 font-medium">{importError}</div>
            )}
          </div>
        </section>
      </div>

      {/* Team Members & Server Hosting */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Команда и сотрудники ({teamMembers.length})
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Учётные записи для работы команды в браузере (руководитель, менеджеры, кладовщики).
            </p>
          </div>

          <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
            {teamMembers.map((m) => (
              <div
                key={m.id}
                className="px-4 py-2.5 flex items-center justify-between gap-3 bg-white text-xs"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900 truncate">{m.name}</div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {ROLE_DEFINITIONS[m.role].title} · {m.title}
                    {m.hasPin ? ' · ПИН защищён' : ''}
                  </div>
                </div>
                {permissions.canEditProducts && (
                  <button
                    type="button"
                    onClick={() => onRemoveTeamMember(m.id)}
                    title="Удалить сотрудника"
                    className="p-1.5 text-slate-400 hover:text-red-600 rounded transition-colors shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>

          {permissions.canEditProducts ? (
            <form onSubmit={handleAddMember} className="space-y-3 pt-2 border-t border-slate-100">
              <div className="text-xs font-medium text-slate-700">Добавить сотрудника</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Имя (например: Менеджер 3)"
                  className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                />
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as RoleId)}
                  className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="manager">Менеджер (резервы)</option>
                  <option value="storekeeper">Кладовщик (перемещения и остатки)</option>
                  <option value="admin">Руководитель / Администратор</option>
                </select>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Должность (необязательно)"
                  className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                />
                <input
                  type="password"
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value)}
                  placeholder="ПИН-код (необязательно)"
                  className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                />
              </div>
              {teamError && <div className="text-xs text-red-700">{teamError}</div>}
              <button
                type="submit"
                disabled={teamBusy}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 disabled:opacity-50 transition-colors"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>{teamBusy ? 'Добавление...' : 'Добавить в команду'}</span>
              </button>
            </form>
          ) : (
            <div className="text-xs text-slate-500">
              Добавлять или удалять сотрудников может только Руководитель (Администратор).
            </div>
          )}
        </section>

        <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Размещение на сервере (nskom.ru)
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Приложение работает как единый веб-сервер (Node.js + React) и легко ставится на ваш VPS с сайтом nskom.ru (например, на поддомен sklad.nskom.ru).
            </p>
          </div>

          <div className="space-y-3 text-xs text-slate-700">
            <div>
              <div className="font-semibold text-slate-900 mb-1">1. Сборка и запуск на сервере</div>
              <pre className="p-3 rounded-lg bg-slate-900 text-slate-100 font-mono text-[11px] overflow-x-auto">
{`npm install
npm run build
PORT=3005 NODE_ENV=production ADMIN_PASSCODE=ваш_пароль npm start`}
              </pre>
            </div>

            <div>
              <div className="font-semibold text-slate-900 mb-1">2. Проксирование в Nginx (поддомен sklad.nskom.ru)</div>
              <pre className="p-3 rounded-lg bg-slate-900 text-slate-100 font-mono text-[11px] overflow-x-auto">
{`server {
  server_name sklad.nskom.ru;
  location / {
    proxy_pass http://127.0.0.1:3005;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
  }
}`}
              </pre>
            </div>

            <p className="text-[11px] text-slate-500">
              Все данные (остатки по 3 городам, перемещения, резервы, сотрудники и журнал) сохраняются на сервере в файле <span className="font-mono">data/warehouse-db.json</span>.
            </p>
          </div>
        </section>
      </div>

      {/* RBAC Matrix */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            Матрица прав доступа (3 роли)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Права проверяются на сервере при каждом действии. Активная роль: {ROLE_DEFINITIONS[currentRole].title}.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-6">Возможность системы</th>
                <th className="py-2.5 px-4 text-center">Менеджер</th>
                <th className="py-2.5 px-4 text-center">Кладовщик</th>
                <th className="py-2.5 px-4 text-center">Администратор</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {PERMISSION_ROWS.map((row) => (
                <tr key={row.key} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-6 text-slate-800">{row.label}</td>
                  {(['manager', 'storekeeper', 'admin'] as RoleId[]).map((rId) => {
                    const allowed = ROLE_DEFINITIONS[rId].permissions[row.key];
                    return (
                      <td key={rId} className="py-2.5 px-4 text-center">
                        {allowed ? (
                          <Check className="w-4 h-4 text-emerald-700 inline-block" />
                        ) : (
                          <X className="w-4 h-4 text-slate-300 inline-block" />
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
