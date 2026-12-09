export type ScreenStateKind = 'loading' | 'empty' | 'no-results' | 'error';

export function ScreenStatePanel({
  state,
  title,
  description,
  onRetry,
  retrying = false,
  onResetFilters,
}: {
  state: ScreenStateKind;
  title: string;
  description?: string;
  onRetry?: () => void;
  retrying?: boolean;
  onResetFilters?: () => void;
}) {
  const isError = state === 'error';

  return (
    <div
      role={isError ? 'alert' : 'status'}
      data-screen-state={state}
      className="py-10 px-4 text-center space-y-2"
    >
      <div
        className={`text-sm font-medium ${
          isError ? 'text-red-700' : 'text-slate-600'
        }`}
      >
        {title}
      </div>
      {description && (
        <div
          className={`text-xs ${
            isError ? 'text-red-600' : 'text-slate-500'
          }`}
        >
          {description}
        </div>
      )}
      {state === 'error' && onRetry && (
        <div className="pt-1">
          <button
            type="button"
            disabled={retrying}
            onClick={onRetry}
            className="px-3.5 py-1.5 rounded-lg bg-[#0F4C81] text-white text-xs font-medium hover:bg-[#0c3f6b] disabled:opacity-50 transition-colors"
          >
            {retrying ? 'Повторная загрузка...' : 'Повторить загрузку'}
          </button>
        </div>
      )}
      {state === 'no-results' && onResetFilters && (
        <div className="pt-1">
          <button
            type="button"
            onClick={onResetFilters}
            className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
          >
            Сбросить фильтры
          </button>
        </div>
      )}
    </div>
  );
}
