import {
  ArrowLeftRight,
  BookmarkCheck,
  History,
  Layers,
  SlidersHorizontal,
  UserCog,
} from 'lucide-react';
import { ROLE_DEFINITIONS, type RoleId } from '../../shared/types.ts';

export type NavSection = 'catalog' | 'transfers' | 'reserves' | 'audit' | 'settings';

interface SidebarProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  currentRole: RoleId;
  userName: string;
  onOpenRoleSwitcher: () => void;
  counts: {
    products: number;
    inTransit: number;
    activeReserves: number;
    ledger: number;
  };
}

export function Sidebar({
  activeSection,
  onNavigate,
  currentRole,
  userName,
  onOpenRoleSwitcher,
  counts,
}: SidebarProps) {
  const roleInfo = ROLE_DEFINITIONS[currentRole];

  const navItems: Array<{
    id: NavSection;
    label: string;
    icon: typeof Layers;
    count?: number;
  }> = [
    { id: 'catalog', label: 'Каталог и остатки', icon: Layers, count: counts.products },
    { id: 'transfers', label: 'Перемещения', icon: ArrowLeftRight, count: counts.inTransit },
    { id: 'reserves', label: 'Резервы', icon: BookmarkCheck, count: counts.activeReserves },
    { id: 'audit', label: 'Движение и аудит', icon: History, count: counts.ledger },
    { id: 'settings', label: 'Курс и импорт CSV', icon: SlidersHorizontal },
  ];

  return (
    <aside className="w-64 shrink-0 border-r border-slate-200 bg-white flex flex-col justify-between min-h-screen">
      <div>
        <div className="h-16 px-6 flex items-center border-b border-slate-200">
          <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            OpticStock
          </span>
        </div>

        <nav className="p-3 space-y-1" aria-label="Разделы склада">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <span className="flex items-center gap-2.5 whitespace-nowrap truncate">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.count !== undefined && (
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      isActive ? 'text-slate-300' : 'text-slate-400'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="px-4 pt-4 pb-2 border-t border-slate-100 mt-2">
          <div className="text-xs font-medium text-slate-500 mb-2">Склады сети</div>
          <div className="space-y-1.5 text-xs text-slate-600">
            <div className="flex items-center justify-between">
              <span>Москва</span>
              <span className="font-mono text-slate-400">MSK</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Санкт-Петербург</span>
              <span className="font-mono text-slate-400">SPB</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Ростов-на-Дону</span>
              <span className="font-mono text-slate-400">ROV</span>
            </div>
          </div>
        </div>
      </div>

      <div className="p-4 border-t border-slate-200 bg-slate-50/70">
        <div className="text-xs text-slate-500 mb-1">Текущая роль</div>
        <div className="text-sm font-semibold text-slate-900 truncate">{roleInfo.title}</div>
        <div className="text-xs text-slate-500 truncate mb-3">{userName}</div>
        <button
          type="button"
          onClick={onOpenRoleSwitcher}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors whitespace-nowrap"
        >
          <UserCog className="w-3.5 h-3.5 shrink-0" />
          <span>Сменить роль</span>
        </button>
      </div>
    </aside>
  );
}
