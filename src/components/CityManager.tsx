import { useCallback, useEffect, useId, useRef, useState, type MouseEvent } from 'react';
import {
  Activity,
  ChevronDown,
  Loader2,
  LocateFixed,
  MapPin,
  RefreshCw,
  Search,
  Star,
  TriangleAlert,
  X,
} from 'lucide-react';
import type { City } from '@/types';
import { PRESET_CITIES } from '@/constants';

export interface CityManagerProps {
  currentCity: City;
  favorites: City[];
  presetCities: City[];
  isFavorite: boolean;
  isLocating: boolean;
  isRefreshing: boolean;
  lastUpdatedAt: number | null;
  onSelectCity: (city: City) => void;
  onToggleFavorite: (city: City) => void;
  onLocateMe: () => void;
  onRefresh: () => void;
  onSearchCities: (query: string) => Promise<City[]>;
}

type SearchStatus = 'idle' | 'loading' | 'success' | 'error';

const SEARCH_DEBOUNCE_MS = 300;
const SEARCH_MIN_LENGTH = 2;

const ICON_BUTTON_CLASS =
  'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50';

const DIALOG_ICON_BUTTON_CLASS =
  'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition-colors hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2';

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function formatUpdatedLabel(lastUpdatedAt: number | null): string {
  if (lastUpdatedAt == null || !Number.isFinite(lastUpdatedAt) || lastUpdatedAt <= 0) return '尚未更新';
  const date = new Date(lastUpdatedAt);
  if (Number.isNaN(date.getTime())) return '尚未更新';
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes} 更新`;
}

function formatCoordinate(value: number, positiveHemisphere: string, negativeHemisphere: string): string {
  if (!Number.isFinite(value)) return '—';
  return `${Math.abs(value).toFixed(2)}°${value >= 0 ? positiveHemisphere : negativeHemisphere}`;
}

function summarizeSearchError(error: unknown): string {
  if (error instanceof Error && error.message.trim().length > 0) return error.message;
  return '城市搜索失败，请检查网络后重试';
}

/**
 * 受控的城市管理组件：sticky 顶部导航 + 收藏城市芯片栏 + 城市搜索弹窗。
 * 所有收藏 / 定位 / 刷新 / 搜索动作都通过 Props 回调上抛，不直接访问 services 或 localStorage。
 * 搜索输入内置 300ms 防抖（trim 后长度 ≥ 2 才调用 onSearchCities）、丢弃过期响应，
 * 并处理 loading / 无结果 / 失败（展示 error.message）状态。
 */
export function CityManager({
  currentCity,
  favorites,
  presetCities,
  isFavorite,
  isLocating,
  isRefreshing,
  lastUpdatedAt,
  onSelectCity,
  onToggleFavorite,
  onLocateMe,
  onRefresh,
  onSearchCities,
}: CityManagerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<City[]>([]);
  const [status, setStatus] = useState<SearchStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const dialogTitleId = useId();
  const searchInputId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const lastFocusedRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);
  const requestSeqRef = useRef(0);
  const onSearchRef = useRef(onSearchCities);

  useEffect(() => {
    onSearchRef.current = onSearchCities;
  }, [onSearchCities]);

  const closeDialog = useCallback(() => {
    requestSeqRef.current += 1;
    setIsOpen(false);
    setQuery('');
    setResults([]);
    setStatus('idle');
    setErrorMessage(null);
  }, []);

  const openDialog = useCallback(() => {
    lastFocusedRef.current =
      typeof document !== 'undefined' && document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    requestSeqRef.current += 1;
    setQuery('');
    setResults([]);
    setStatus('idle');
    setErrorMessage(null);
    setIsOpen(true);
  }, []);

  // 搜索防抖 + 请求竞态处理：每次 query / 开关变化都会推进序号，过期响应直接丢弃。
  useEffect(() => {
    if (!isOpen) return;
    const seq = ++requestSeqRef.current;
    const trimmed = query.trim();

    if (trimmed.length < SEARCH_MIN_LENGTH) {
      setResults([]);
      setStatus('idle');
      setErrorMessage(null);
      return;
    }

    setResults([]);
    setErrorMessage(null);
    setStatus('loading');

    const timer = window.setTimeout(() => {
      if (requestSeqRef.current !== seq) return;
      let request: Promise<City[]>;
      try {
        request = onSearchRef.current(trimmed);
      } catch (error) {
        request = Promise.reject(error);
      }
      Promise.resolve(request).then(
        (cities) => {
          if (requestSeqRef.current !== seq) return;
          setResults(Array.isArray(cities) ? cities : []);
          setStatus('success');
        },
        (error: unknown) => {
          if (requestSeqRef.current !== seq) return;
          setResults([]);
          setStatus('error');
          setErrorMessage(summarizeSearchError(error));
        },
      );
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timer);
      if (requestSeqRef.current === seq) requestSeqRef.current += 1;
    };
  }, [query, isOpen]);

  // 输入框自动聚焦 + 关闭后把焦点还给打开弹窗前的元素。
  useEffect(() => {
    if (isOpen) {
      inputRef.current?.focus();
    } else if (wasOpenRef.current) {
      lastFocusedRef.current?.focus();
    }
    wasOpenRef.current = isOpen;
  }, [isOpen]);

  // Escape 关闭弹窗 + Tab 焦点陷阱（监听 document，防止焦点穿出模态框）。
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeDialog();
        return;
      }
      if (event.key !== 'Tab') return;
      const dialog = dialogRef.current;
      if (!dialog) return;
      const focusables = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      if (event.shiftKey) {
        if (active === first || !dialog.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || !dialog.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, closeDialog]);

  const handleSelectCity = useCallback(
    (city: City) => {
      onSelectCity(city);
      closeDialog();
    },
    [onSelectCity, closeDialog],
  );

  const handleOverlayClick = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) closeDialog();
  };

  const favoriteList = Array.isArray(favorites) ? favorites : [];
  const hotCities =
    Array.isArray(presetCities) && presetCities.length > 0 ? presetCities : PRESET_CITIES;
  const trimmedQuery = query.trim();
  const updatedLabel = formatUpdatedLabel(lastUpdatedAt);
  const favoriteActionLabel = isFavorite ? '取消收藏当前城市' : '收藏当前城市';

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 shadow-sm backdrop-blur">
        <nav aria-label="RunCast 顶部导航" className="mx-auto w-full max-w-6xl px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <div className="flex min-w-0 shrink-0 items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-600 text-white shadow-sm">
                <Activity className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="whitespace-nowrap text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                RunCast <span className="text-sky-600">跑者天气</span>
              </span>
            </div>

            <div className="ml-auto flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={openDialog}
                aria-haspopup="dialog"
                aria-expanded={isOpen}
                aria-label={`选择城市，当前城市：${currentCity.name}`}
                className="inline-flex h-11 min-w-0 max-w-[9.5rem] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 text-sm font-medium text-slate-700 transition-colors hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2 sm:max-w-[14rem]"
              >
                <MapPin className="h-4 w-4 shrink-0 text-sky-600" aria-hidden="true" />
                <span className="max-w-[5rem] truncate sm:max-w-[9rem]">{currentCity.name}</span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onLocateMe}
                disabled={isLocating}
                aria-label="定位当前位置"
                aria-busy={isLocating || undefined}
                title="定位当前位置"
                className={ICON_BUTTON_CLASS}
              >
                {isLocating ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <LocateFixed className="h-4 w-4" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={() => onToggleFavorite(currentCity)}
                aria-label={favoriteActionLabel}
                aria-pressed={isFavorite}
                title={favoriteActionLabel}
                className={ICON_BUTTON_CLASS}
              >
                <Star
                  className={`h-4 w-4 ${isFavorite ? 'fill-amber-400 text-amber-500' : ''}`}
                  aria-hidden="true"
                />
              </button>

              <button
                type="button"
                onClick={onRefresh}
                disabled={isRefreshing}
                aria-label="刷新天气"
                aria-busy={isRefreshing || undefined}
                title="刷新天气"
                className={ICON_BUTTON_CLASS}
              >
                {isRefreshing ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                )}
              </button>

              <span className="whitespace-nowrap px-0.5 text-xs text-slate-500 tabular-nums" aria-live="polite">
                {updatedLabel}
              </span>
            </div>
          </div>
        </nav>

        {favoriteList.length > 0 ? (
          <div className="border-t border-slate-100 bg-slate-50/70">
            <div className="mx-auto w-full max-w-6xl px-4 py-2">
              <ul className="flex items-center gap-2 overflow-x-auto pb-0.5" aria-label="收藏城市快捷切换">
                {favoriteList.map((city, index) => {
                  const isCurrent = city.id === currentCity.id;
                  return (
                    <li key={`${city.id}-${index}`} className="shrink-0">
                      <button
                        type="button"
                        onClick={() => onSelectCity(city)}
                        aria-current={isCurrent ? 'true' : undefined}
                        title={city.name}
                        className={`inline-flex h-8 max-w-[10rem] items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2 ${
                          isCurrent
                            ? 'border-sky-300 bg-sky-50 text-sky-700'
                            : 'border-slate-200 bg-white text-slate-600 hover:border-sky-200 hover:text-sky-700'
                        }`}
                      >
                        <Star
                          className={`h-3.5 w-3.5 shrink-0 ${isCurrent ? 'fill-sky-500 text-sky-500' : 'text-slate-400'}`}
                          aria-hidden="true"
                        />
                        <span className="min-w-0 max-w-[8rem] truncate">{city.name}</span>
                        {isCurrent ? <span className="text-xs font-normal">当前</span> : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        ) : null}
      </header>

      {isOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/45 p-4 pt-[8vh] backdrop-blur-sm"
          role="presentation"
          onClick={handleOverlayClick}
        >
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={dialogTitleId}
            className="flex max-h-[84vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
              <div className="min-w-0">
                <h2 id={dialogTitleId} className="text-lg font-bold tracking-tight text-slate-900">
                  搜索城市
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">搜索并切换城市，或从热门城市中快速选择</p>
              </div>
              <button
                type="button"
                onClick={closeDialog}
                aria-label="关闭城市搜索"
                className={DIALOG_ICON_BUTTON_CLASS}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="overflow-y-auto px-5 pb-5 pt-4">
              <label htmlFor={searchInputId} className="sr-only">
                搜索城市
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  ref={inputRef}
                  id={searchInputId}
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="输入城市名（至少 2 个字符）"
                  autoComplete="off"
                  spellCheck={false}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-sky-400 focus:bg-white focus:ring-2 focus:ring-sky-500/20"
                />
              </div>

              {trimmedQuery.length === 1 ? (
                <p className="mt-2 text-xs text-slate-500">再输入至少 1 个字符即可开始搜索。</p>
              ) : null}

              {status === 'loading' ? (
                <p role="status" className="mt-2 flex items-center gap-1.5 text-xs font-medium text-sky-700">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  正在搜索城市…
                </p>
              ) : null}

              {status === 'error' && errorMessage ? (
                <p
                  role="alert"
                  className="mt-2 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm leading-relaxed text-rose-700"
                >
                  <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="min-w-0 break-words">{errorMessage}</span>
                </p>
              ) : null}

              {status === 'success' && results.length > 0 ? (
                <ul className="mt-3 max-h-64 space-y-1.5 overflow-y-auto pr-0.5" aria-label="城市搜索结果">
                  {results.map((city, index) => {
                    const region = [city.admin1, city.country]
                      .filter((part): part is string => typeof part === 'string' && part.trim().length > 0)
                      .join(' · ');
                    return (
                      <li key={`${city.id}-${index}`}>
                        <button
                          type="button"
                          onClick={() => handleSelectCity(city)}
                          className="flex w-full items-start justify-between gap-3 rounded-xl border border-transparent px-3 py-2.5 text-left transition-colors hover:border-sky-200 hover:bg-sky-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                              <span className="min-w-0 break-words text-sm font-semibold text-slate-900">
                                {city.name}
                              </span>
                              <span className="min-w-0 break-words text-xs text-slate-500">
                                {region || '地区未知'}
                              </span>
                            </span>
                            <span className="mt-1 block break-words text-xs text-slate-500 tabular-nums">
                              {formatCoordinate(city.latitude, 'N', 'S')} ·{' '}
                              {formatCoordinate(city.longitude, 'E', 'W')}
                            </span>
                          </span>
                          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" aria-hidden="true" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : null}

              {status === 'success' && results.length === 0 ? (
                <div
                  role="status"
                  className="mt-3 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-5 text-center"
                >
                  <p className="text-sm font-medium text-slate-600">未找到匹配的城市</p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">
                    请尝试输入更完整的城市名，或从下方热门城市中选择。
                  </p>
                </div>
              ) : null}

              <div className="mt-4 border-t border-slate-100 pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold tracking-wide text-slate-500">热门城市</h3>
                  <span className="text-xs text-slate-500">点击即可切换</span>
                </div>
                <ul className="mt-2.5 flex flex-wrap gap-2" aria-label="热门城市快捷选择">
                  {hotCities.map((city, index) => {
                    const isCurrent = city.id === currentCity.id;
                    return (
                      <li key={`${city.id}-${index}`} className="min-w-0 max-w-full">
                        <button
                          type="button"
                          onClick={() => handleSelectCity(city)}
                          aria-current={isCurrent ? 'true' : undefined}
                          className={`inline-flex min-h-[36px] max-w-full items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-1 ${
                            isCurrent
                              ? 'border-sky-300 bg-sky-50 font-semibold text-sky-700'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-sky-300 hover:bg-sky-50'
                          }`}
                        >
                          <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span className="min-w-0 max-w-[10rem] truncate">{city.name}</span>
                          {isCurrent ? <span className="text-xs font-normal text-sky-600">当前</span> : null}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
