import { useEffect, useState } from 'react';
import { Lock, ShieldCheck, UserCheck } from 'lucide-react';
import { ROLE_DEFINITIONS, type PublicAccountHint } from '../../shared/types.ts';

interface AuthGateProps {
  needsInitialSetup: boolean;
  accounts: PublicAccountHint[];
  onCompleteSetup: (payload: {
    directorPassword: string;
    memberPasswords: Record<string, string>;
  }) => Promise<void>;
  onLogin: (payload: {
    memberId?: string;
    login?: string;
    password: string;
  }) => Promise<void>;
}

export function AuthGate({
  needsInitialSetup,
  accounts,
  onCompleteSetup,
  onLogin,
}: AuthGateProps) {
  // First-run setup state
  const [directorPassword, setDirectorPassword] = useState('');
  const [directorConfirm, setDirectorConfirm] = useState('');
  const [memberPasswords, setMemberPasswords] = useState<Record<string, string>>({});

  // Regular login state
  const defaultAccount = accounts.find((a) => a.role === 'manager') ?? accounts[0] ?? null;
  const [selectedId, setSelectedId] = useState<string>(defaultAccount?.id ?? '');
  const [loginMode, setLoginMode] = useState<'select' | 'manual'>('select');
  const [manualLogin, setManualLogin] = useState('');
  const [password, setPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (accounts.length > 0 && !accounts.some((a) => a.id === selectedId)) {
      const next = accounts.find((a) => a.role === 'manager') ?? accounts[0];
      if (next) setSelectedId(next.id);
    }
  }, [accounts, selectedId]);

  const otherAccounts = accounts.filter((a) => a.role !== 'admin');
  const selectedAccount = accounts.find((a) => a.id === selectedId) ?? null;

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (directorPassword.trim().length < 4 || directorPassword.length > 128) {
      setError('Пароль руководителя должен содержать от 4 до 128 символов');
      return;
    }
    if (directorPassword !== directorConfirm) {
      setError('Пароли руководителя не совпадают');
      return;
    }
    for (const [mId, pwd] of Object.entries(memberPasswords)) {
      if (pwd !== '' && (pwd.trim().length < 4 || pwd.length > 128)) {
        const acc = accounts.find((a) => a.id === mId);
        setError(`Пароль для «${acc?.name ?? mId}» должен содержать от 4 до 128 символов`);
        return;
      }
    }
    setSubmitting(true);
    try {
      await onCompleteSetup({
        directorPassword,
        memberPasswords,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось сохранить пароли');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!password) {
      setError('Введите пароль');
      return;
    }
    if (loginMode === 'manual' && !manualLogin.trim()) {
      setError('Введите логин сотрудника');
      return;
    }
    if (loginMode === 'select' && !selectedId) {
      setError('Выберите профиль сотрудника');
      return;
    }
    setSubmitting(true);
    try {
      if (loginMode === 'manual') {
        await onLogin({ login: manualLogin.trim(), password });
      } else {
        await onLogin({ memberId: selectedId, password });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка авторизации');
    } finally {
      setSubmitting(false);
    }
  };

  if (needsInitialSetup) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-xl bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-200 bg-slate-50 flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#0F4C81] text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900">
                OpticStock — Первичная настройка доступа
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Задайте пароль Руководителя и, при желании, начальные пароли для сотрудников.
              </p>
            </div>
          </div>

          <form onSubmit={handleSetupSubmit} className="p-6 space-y-5">
            <div className="p-4 rounded-lg border border-slate-200 bg-slate-50/70 space-y-3">
              <div className="text-xs font-semibold text-slate-900">
                Пароль Руководителя (обязательно)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Новый пароль (мин. 4 символа)
                  </label>
                  <input
                    type="password"
                    required
                    value={directorPassword}
                    onChange={(e) => setDirectorPassword(e.target.value)}
                    placeholder="Введите пароль"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Повторите пароль
                  </label>
                  <input
                    type="password"
                    required
                    value={directorConfirm}
                    onChange={(e) => setDirectorConfirm(e.target.value)}
                    placeholder="Повторите пароль"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
                  />
                </div>
              </div>
            </div>

            {otherAccounts.length > 0 && (
              <div className="space-y-2.5">
                <div className="text-xs font-semibold text-slate-800">
                  Пароли команды (можно задать сейчас или позже в «Настройках управления»)
                </div>
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                  {otherAccounts.map((acc) => (
                    <div
                      key={acc.id}
                      className="px-3.5 py-2.5 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div>
                        <div className="text-xs font-semibold text-slate-900">{acc.name}</div>
                        <div className="text-[11px] text-slate-500">
                          {ROLE_DEFINITIONS[acc.role].title} · @{acc.login}
                        </div>
                      </div>
                      <input
                        type="password"
                        value={memberPasswords[acc.id] ?? ''}
                        onChange={(e) =>
                          setMemberPasswords((prev) => ({ ...prev, [acc.id]: e.target.value }))
                        }
                        placeholder="Пароль (необязательно)"
                        className="w-full sm:w-52 px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-900"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {error && <div className="text-xs font-medium text-red-700">{error}</div>}

            <div className="flex items-center justify-between gap-4 pt-2 border-t border-slate-100">
              <span className="text-[11px] text-slate-500">
                После настройки браузер запомнит сессию автоматически.
              </span>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 rounded-lg bg-[#0F4C81] text-white text-xs font-semibold hover:bg-[#0c3f6b] disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                {submitting ? 'Сохранение...' : 'Сохранить и войти'}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#0F4C81] text-white flex items-center justify-center shrink-0">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900">OpticStock</h1>
              <p className="text-xs text-slate-500">Вход в складскую систему</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setLoginMode((m) => (m === 'select' ? 'manual' : 'select'));
              setError(null);
            }}
            className="text-xs text-[#0F4C81] hover:underline font-medium whitespace-nowrap"
          >
            {loginMode === 'select' ? 'Ввести логин вручную' : 'Выбрать из списка'}
          </button>
        </div>

        <form onSubmit={handleLoginSubmit} className="p-6 space-y-4">
          {loginMode === 'select' ? (
            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-700">Профиль сотрудника</label>
              <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                {accounts.map((acc) => {
                  const active = selectedId === acc.id;
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(acc.id);
                        setError(null);
                      }}
                      className={`w-full px-3.5 py-2.5 rounded-lg border text-left transition-colors flex items-center justify-between gap-2 ${
                        active
                          ? 'border-[#0F4C81] bg-slate-50'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 truncate">
                          {acc.name}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {ROLE_DEFINITIONS[acc.role].title} · @{acc.login}
                        </div>
                      </div>
                      {!acc.hasPassword && acc.role !== 'admin' && (
                        <span className="text-[11px] text-amber-700 shrink-0">Без пароля</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Логин сотрудника
              </label>
              <input
                type="text"
                required
                value={manualLogin}
                onChange={(e) => setManualLogin(e.target.value)}
                placeholder="Например: manager1 или director"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Пароль
              {loginMode === 'select' && selectedAccount ? ` для «${selectedAccount.name}»` : ''}
            </label>
            <input
              type="password"
              required
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Введите пароль"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F4C81]/20"
            />
          </div>

          {error && <div className="text-xs font-medium text-red-700">{error}</div>}

          <button
            type="submit"
            disabled={submitting}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F4C81] text-white text-xs font-semibold hover:bg-[#0c3f6b] disabled:opacity-50 transition-colors"
          >
            <UserCheck className="w-4 h-4" />
            <span>{submitting ? 'Проверка...' : 'Войти в систему'}</span>
          </button>

          <p className="text-[11px] text-slate-500 text-center">
            Достаточно войти один раз — ваша сессия запомнится в этом браузере. Доступ к профилю
            Руководителя и других сотрудников защищён паролем.
          </p>
        </form>
      </div>
    </div>
  );
}
