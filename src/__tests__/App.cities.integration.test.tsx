import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MockInstance } from 'vitest';
import type { City, WeatherBundle } from '@/types';
import { DEFAULT_CITY, PRESET_CITIES } from '@/constants';

vi.mock('@/services', async () => {
  const actual = await vi.importActual<typeof import('@/services')>('@/services');
  return {
    ...actual,
    fetchWeatherBundle: vi.fn(),
    searchCities: vi.fn(),
    getCurrentPositionCity: vi.fn(),
  };
});

import App from '@/App';
import { fetchWeatherBundle, getCurrentPositionCity, searchCities } from '@/services';
import {
  BASE_DATE,
  LOCATED_CITY,
  QINGDAO_CITY,
  SHANGHAI_CITY,
  TOKYO_CITY,
  makeBundle,
} from './fixtures';

const fetchMock = vi.mocked(fetchWeatherBundle);
const searchMock = vi.mocked(searchCities);
const locateMock = vi.mocked(getCurrentPositionCity);

const FAVORITES_KEY = 'runcast:favorites:v1';
const LAST_CITY_KEY = 'runcast:last_city:v1';

let consoleErrorSpy: MockInstance;
let unhandledRejections: unknown[];

const onUnhandledRejection = (reason: unknown) => {
  unhandledRejections.push(reason);
};

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  unhandledRejections = [];
  process.on('unhandledRejection', onUnhandledRejection);
  consoleErrorSpy = vi.spyOn(console, 'error');

  fetchMock.mockReset();
  fetchMock.mockImplementation((city: City) => Promise.resolve(makeBundle({ city })));
  searchMock.mockReset();
  searchMock.mockImplementation(() => Promise.resolve([]));
  locateMock.mockReset();
});

afterEach(async () => {
  cleanup();
  vi.useRealTimers();
  await new Promise((resolve) => setTimeout(resolve, 0));
  process.off('unhandledRejection', onUnhandledRejection);

  const errorCalls = consoleErrorSpy ? [...consoleErrorSpy.mock.calls] : [];
  consoleErrorSpy?.mockRestore();
  vi.restoreAllMocks();

  expect(unhandledRejections, 'unhandled promise rejections were detected').toEqual([]);
  expect(errorCalls, 'console.error was called (React key / act warnings?)').toEqual([]);
});

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason?: unknown) => void;
}

function createDeferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function readStored<T>(key: string): T | null {
  const raw = localStorage.getItem(key);
  return raw === null ? null : (JSON.parse(raw) as T);
}

async function renderApp(): Promise<ReturnType<typeof render>> {
  const utils = render(<App />);
  await screen.findByTestId('weather-dashboard');
  return utils;
}

function openSearch(): { dialog: HTMLElement; input: HTMLElement } {
  fireEvent.click(screen.getByRole('button', { name: '选择城市，当前城市：北京' }));
  const dialog = screen.getByRole('dialog', { name: '搜索城市' });
  const input = within(dialog).getByRole('searchbox', { name: '搜索城市' });
  return { dialog, input };
}

/* -------------------------------------------------------------------------- */
/* AC-07 — 搜索、切换、收藏、定位与持久化                                       */
/* -------------------------------------------------------------------------- */

describe('AC-07 城市搜索防抖与城市切换', () => {
  it('debounces search by 300ms, shows candidates and switches city with selection reset', async () => {
    searchMock.mockResolvedValueOnce([QINGDAO_CITY]);
    render(<App />);
    await screen.findByTestId('weather-dashboard');

    // Select a non-zero hour first so the reset after switching city is observable.
    const initialHourList = screen.getByRole('list', { name: '逐小时跑步评估列表' });
    fireEvent.click(within(initialHourList).getAllByRole('button')[2]);
    expect(screen.getByTestId('selected-hour-detail')).toHaveAttribute('data-selected-index', '2');

    vi.useFakeTimers();
    const { dialog, input } = openSearch();
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(input).toHaveFocus();

    // Shorter than 2 chars after trim: no service call even after waiting.
    fireEvent.change(input, { target: { value: ' 青 ' } });
    expect(within(dialog).getByText('再输入至少 1 个字符即可开始搜索。')).toBeInTheDocument();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(searchMock).not.toHaveBeenCalled();

    // The 300ms timer is measured from the latest input, and the query is trimmed.
    fireEvent.change(input, { target: { value: '青岛' } });
    expect(within(dialog).getByRole('status')).toHaveTextContent('正在搜索城市…');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
    });
    expect(searchMock).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: ' 青岛  ' } });
    expect(within(dialog).getByRole('status')).toHaveTextContent('正在搜索城市…');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(299);
    });
    expect(searchMock).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    await act(async () => {
      await Promise.resolve();
    });
    expect(searchMock).toHaveBeenCalledTimes(1);
    expect(searchMock).toHaveBeenCalledWith('青岛');

    const results = within(dialog).getByRole('list', { name: '城市搜索结果' });
    expect(within(results).getByText('青岛')).toBeInTheDocument();
    expect(within(results).getByText('山东省 · 中国')).toBeInTheDocument();
    expect(within(results).getByText('36.07°N · 120.38°E')).toBeInTheDocument();
    expect(within(dialog).queryByText('未找到匹配的城市')).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();

    await act(async () => {
      fireEvent.click(within(results).getByRole('button'));
    });
    vi.useRealTimers();

    // Dialog closes, a new request is issued for the new city, and the hour selection resets.
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: '选择城市，当前城市：青岛' })).toBeInTheDocument(),
    );
    await waitFor(() => expect(screen.queryByTestId('app-loading')).not.toBeInTheDocument());
    expect(screen.getByTestId('weather-dashboard')).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenNthCalledWith(1, DEFAULT_CITY, { forceRefresh: false });
    expect(fetchMock).toHaveBeenNthCalledWith(2, QINGDAO_CITY, { forceRefresh: false });

    expect(screen.getByTestId('selected-hour-detail')).toHaveAttribute('data-selected-index', '0');
    expect(screen.getByTestId('selected-hour-detail')).toHaveAttribute(
      'data-selected-time',
      `${BASE_DATE}T00:00`,
    );
    const hourButtons = within(screen.getByRole('list', { name: '逐小时跑步评估列表' })).getAllByRole(
      'button',
    );
    expect(hourButtons[0]).toHaveAttribute('aria-pressed', 'true');
    expect(hourButtons[2]).toHaveAttribute('aria-pressed', 'false');
    expect(within(screen.getByTestId('hero-score')).getByText('青岛')).toBeInTheDocument();
    expect(readStored<City>(LAST_CITY_KEY)).toMatchObject({ id: QINGDAO_CITY.id, name: '青岛' });
  });

  it('shows Chinese error messages for failed searches and a friendly empty state', async () => {
    await renderApp();
    vi.useFakeTimers();
    const { dialog, input } = openSearch();

    searchMock.mockRejectedValueOnce(new Error('城市搜索失败，请检查网络后重试'));
    fireEvent.change(input, { target: { value: '青岛' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    await act(async () => {
      await Promise.resolve();
    });
    expect(within(dialog).getByRole('alert')).toHaveTextContent('城市搜索失败，请检查网络后重试');
    expect(within(dialog).queryByRole('list', { name: '城市搜索结果' })).not.toBeInTheDocument();

    searchMock.mockResolvedValueOnce([]);
    fireEvent.change(input, { target: { value: 'Atlantis' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    await act(async () => {
      await Promise.resolve();
    });
    expect(within(dialog).getByText('未找到匹配的城市')).toBeInTheDocument();
    expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('list', { name: '城市搜索结果' })).not.toBeInTheDocument();

    // English queries are supported as well (e.g. "Tokyo" → 东京).
    searchMock.mockResolvedValueOnce([TOKYO_CITY]);
    fireEvent.change(input, { target: { value: 'Tokyo' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    await act(async () => {
      await Promise.resolve();
    });
    const tokyoResults = within(dialog).getByRole('list', { name: '城市搜索结果' });
    expect(within(tokyoResults).getByText('东京')).toBeInTheDocument();
    expect(within(tokyoResults).getByText('东京都 · 日本')).toBeInTheDocument();
    expect(within(dialog).queryByText('未找到匹配的城市')).not.toBeInTheDocument();

    vi.useRealTimers();
    // The dialog stays usable and still closes on Escape.
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('discards stale search responses when the query changes before the previous response arrives', async () => {
    await renderApp();
    vi.useFakeTimers();
    const firstResponse = createDeferred<City[]>();
    const secondResponse = createDeferred<City[]>();
    searchMock.mockReturnValueOnce(firstResponse.promise).mockReturnValueOnce(secondResponse.promise);
    const { dialog, input } = openSearch();

    fireEvent.change(input, { target: { value: '青岛' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    expect(searchMock).toHaveBeenNthCalledWith(1, '青岛');

    fireEvent.change(input, { target: { value: '东京' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    expect(searchMock).toHaveBeenNthCalledWith(2, '东京');

    // The newer response arrives first and is rendered.
    await act(async () => {
      secondResponse.resolve([TOKYO_CITY]);
      await Promise.resolve();
    });
    await act(async () => {
      await Promise.resolve();
    });
    let results = within(dialog).getByRole('list', { name: '城市搜索结果' });
    expect(within(results).getByText('东京')).toBeInTheDocument();

    // The older response arrives later and must be ignored.
    await act(async () => {
      firstResponse.resolve([QINGDAO_CITY]);
      await Promise.resolve();
    });
    await act(async () => {
      await Promise.resolve();
    });
    results = within(dialog).getByRole('list', { name: '城市搜索结果' });
    expect(within(results).getByText('东京')).toBeInTheDocument();
    expect(within(results).queryByText('青岛')).not.toBeInTheDocument();
    vi.useRealTimers();
  });
});

describe('AC-07 收藏、上限与刷新后持久化', () => {
  it('toggles favorites, persists them and restores last city + favorites on remount', async () => {
    const { unmount } = await renderApp();

    // Initially no favorites.
    const star = screen.getByRole('button', { name: '收藏当前城市' });
    expect(star).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByRole('list', { name: '收藏城市快捷切换' })).not.toBeInTheDocument();

    fireEvent.click(star);
    const starOn = screen.getByRole('button', { name: '取消收藏当前城市' });
    expect(starOn).toHaveAttribute('aria-pressed', 'true');
    const chips = screen.getByRole('list', { name: '收藏城市快捷切换' });
    expect(within(chips).getAllByRole('listitem')).toHaveLength(1);
    const beijingChip = within(chips).getByRole('button', { name: /北京/ });
    expect(beijingChip).toHaveAttribute('aria-current', 'true');
    expect(beijingChip).toHaveTextContent('当前');
    expect(readStored<City[]>(FAVORITES_KEY)).toEqual([
      expect.objectContaining({ id: DEFAULT_CITY.id, name: '北京' }),
    ]);

    // Unfavorite → persisted as [] and the chip bar disappears.
    fireEvent.click(starOn);
    expect(screen.getByRole('button', { name: '收藏当前城市' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByRole('list', { name: '收藏城市快捷切换' })).not.toBeInTheDocument();
    expect(readStored<City[]>(FAVORITES_KEY)).toEqual([]);

    // Favorite Beijing again, then switch to Shanghai via a hot-city shortcut.
    fireEvent.click(screen.getByRole('button', { name: '收藏当前城市' }));
    fireEvent.click(screen.getByRole('button', { name: '选择城市，当前城市：北京' }));
    const dialog = screen.getByRole('dialog', { name: '搜索城市' });
    const hotList = within(dialog).getByRole('list', { name: '热门城市快捷选择' });
    expect(within(hotList).getAllByRole('listitem')).toHaveLength(8);
    fireEvent.click(within(hotList).getByRole('button', { name: '上海' }));

    await waitFor(() =>
      expect(screen.getByRole('button', { name: '选择城市，当前城市：上海' })).toBeInTheDocument(),
    );
    await waitFor(() => expect(screen.queryByTestId('app-loading')).not.toBeInTheDocument());
    expect(fetchMock).toHaveBeenLastCalledWith(SHANGHAI_CITY, { forceRefresh: false });
    expect(readStored<City>(LAST_CITY_KEY)).toMatchObject({ id: SHANGHAI_CITY.id, name: '上海' });

    // Favorite Shanghai as well.
    fireEvent.click(screen.getByRole('button', { name: '收藏当前城市' }));
    expect(readStored<City[]>(FAVORITES_KEY)?.map((city) => city.id)).toEqual([
      DEFAULT_CITY.id,
      SHANGHAI_CITY.id,
    ]);
    const chipsAfter = screen.getByRole('list', { name: '收藏城市快捷切换' });
    expect(within(chipsAfter).getAllByRole('listitem')).toHaveLength(2);
    expect(within(chipsAfter).getByRole('button', { name: /上海/ })).toHaveAttribute(
      'aria-current',
      'true',
    );

    // Simulate a page refresh: unmount, keep localStorage, render a fresh App.
    unmount();
    fetchMock.mockClear();
    await renderApp();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(SHANGHAI_CITY, { forceRefresh: false });
    expect(screen.getByRole('button', { name: '选择城市，当前城市：上海' })).toBeInTheDocument();
    expect(within(screen.getByTestId('hero-score')).getByText('上海')).toBeInTheDocument();

    const restoredChips = screen.getByRole('list', { name: '收藏城市快捷切换' });
    expect(within(restoredChips).getAllByRole('listitem')).toHaveLength(2);
    expect(within(restoredChips).getByRole('button', { name: /北京/ })).toBeInTheDocument();
    expect(within(restoredChips).getByRole('button', { name: /上海/ })).toHaveAttribute(
      'aria-current',
      'true',
    );
    expect(screen.getByRole('button', { name: '取消收藏当前城市' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByTestId('selected-hour-detail')).toHaveAttribute('data-selected-index', '0');
  });

  it('caps favorites at 8 and shows a dismissible Chinese limit notice', async () => {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(PRESET_CITIES));
    localStorage.setItem(LAST_CITY_KEY, JSON.stringify(QINGDAO_CITY));

    await renderApp();

    expect(screen.getByRole('button', { name: '选择城市，当前城市：青岛' })).toBeInTheDocument();
    expect(readStored<City[]>(FAVORITES_KEY)).toHaveLength(8);
    const star = screen.getByRole('button', { name: '收藏当前城市' });
    expect(star).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(star);

    const banner = await screen.findByTestId('favorite-error-banner');
    expect(banner).toHaveAttribute('role', 'alert');
    expect(banner).toHaveTextContent('最多收藏 8 个城市，请先取消一个收藏后再试');
    expect(readStored<City[]>(FAVORITES_KEY)).toHaveLength(8);
    expect(screen.getByRole('button', { name: '收藏当前城市' })).toHaveAttribute('aria-pressed', 'false');
    const chips = screen.getByRole('list', { name: '收藏城市快捷切换' });
    expect(within(chips).getAllByRole('listitem')).toHaveLength(8);

    fireEvent.click(screen.getByTestId('favorite-error-dismiss'));
    await waitFor(() =>
      expect(screen.queryByTestId('favorite-error-banner')).not.toBeInTheDocument(),
    );
  });

  it('shows a non-blocking notice when localStorage refuses the favorite write', async () => {
    await renderApp();
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });

    fireEvent.click(screen.getByRole('button', { name: '收藏当前城市' }));

    const banner = await screen.findByTestId('favorite-error-banner');
    expect(banner).toHaveTextContent('收藏已更新，但本地保存失败，刷新页面后可能无法保留');
    expect(screen.getByRole('button', { name: '取消收藏当前城市' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    // The in-memory favorite is still reflected in the chip bar.
    expect(screen.getByRole('list', { name: '收藏城市快捷切换' })).toBeInTheDocument();

    setItemSpy.mockRestore();
    fireEvent.click(screen.getByTestId('favorite-error-dismiss'));
    await waitFor(() =>
      expect(screen.queryByTestId('favorite-error-banner')).not.toBeInTheDocument(),
    );
  });
});

describe('AC-07 城市切换竞态边界', () => {
  it('ignores a late response from the previous city after the user has switched', async () => {
    const beijingCall = createDeferred<WeatherBundle>();
    const shanghaiCall = createDeferred<WeatherBundle>();
    fetchMock.mockReset();
    fetchMock
      .mockReturnValueOnce(beijingCall.promise)
      .mockReturnValueOnce(shanghaiCall.promise)
      .mockImplementation((city: City) => Promise.resolve(makeBundle({ city })));

    render(<App />);
    // The header stays usable while the first load is still pending.
    expect(screen.getByTestId('app-loading')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '选择城市，当前城市：北京' }));
    const dialog = screen.getByRole('dialog', { name: '搜索城市' });
    const hotList = within(dialog).getByRole('list', { name: '热门城市快捷选择' });
    fireEvent.click(within(hotList).getByRole('button', { name: '上海' }));

    expect(screen.getByRole('button', { name: '选择城市，当前城市：上海' })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenNthCalledWith(1, DEFAULT_CITY, { forceRefresh: false });
    expect(fetchMock).toHaveBeenNthCalledWith(2, SHANGHAI_CITY, { forceRefresh: false });
    // Switching city shows the skeleton and never flashes the previous city's data.
    expect(screen.getByTestId('app-loading')).toBeInTheDocument();
    expect(screen.queryByTestId('weather-dashboard')).not.toBeInTheDocument();

    await act(async () => {
      shanghaiCall.resolve(makeBundle({ city: SHANGHAI_CITY }));
    });
    await waitFor(() => expect(screen.getByTestId('weather-dashboard')).toBeInTheDocument());
    expect(within(screen.getByTestId('hero-score')).getByText('上海')).toBeInTheDocument();

    // The previous city's response arrives last and must be dropped.
    await act(async () => {
      beijingCall.resolve(makeBundle({ city: DEFAULT_CITY }));
    });
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.getByRole('button', { name: '选择城市，当前城市：上海' })).toBeInTheDocument();
    expect(within(screen.getByTestId('hero-score')).getByText('上海')).toBeInTheDocument();
    expect(screen.getByTestId('weather-dashboard')).toBeInTheDocument();
    expect(screen.queryByTestId('app-loading')).not.toBeInTheDocument();
  });
});

describe('AC-07 定位成功与失败', () => {
  it('switches to the located city and persists it, then handles location failures with a dismissible banner', async () => {
    const locateCall = createDeferred<City>();
    locateMock.mockReturnValueOnce(locateCall.promise);
    await renderApp();

    fireEvent.click(screen.getByRole('button', { name: '定位当前位置' }));
    const locatingButton = screen.getByRole('button', { name: '定位当前位置' });
    expect(locatingButton).toBeDisabled();
    expect(locatingButton).toHaveAttribute('aria-busy', 'true');
    // The old dashboard stays visible while the location request is pending.
    expect(screen.getByTestId('weather-dashboard')).toBeInTheDocument();

    await act(async () => {
      locateCall.resolve(LOCATED_CITY);
    });

    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: '选择城市，当前城市：当前位置' }),
      ).toBeInTheDocument(),
    );
    await waitFor(() => expect(screen.queryByTestId('app-loading')).not.toBeInTheDocument());
    expect(fetchMock).toHaveBeenLastCalledWith(LOCATED_CITY, { forceRefresh: false });
    expect(readStored<City>(LAST_CITY_KEY)).toMatchObject({
      id: LOCATED_CITY.id,
      name: '当前位置',
      country: '当前定位',
    });
    expect(within(screen.getByTestId('hero-score')).getByText('当前位置')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '定位当前位置' })).toBeEnabled();
    expect(screen.queryByTestId('locate-error-banner')).not.toBeInTheDocument();

    // Service rejection: show the Chinese message in locate-error-banner and dismiss it.
    locateMock.mockRejectedValueOnce(new Error('定位权限被拒绝，请在浏览器设置中允许定位后重试'));
    fireEvent.click(screen.getByRole('button', { name: '定位当前位置' }));
    const banner = await screen.findByTestId('locate-error-banner');
    expect(banner).toHaveAttribute('role', 'alert');
    expect(
      within(banner).getByText('定位权限被拒绝，请在浏览器设置中允许定位后重试'),
    ).toBeInTheDocument();
    // The existing dashboard and city remain untouched.
    expect(screen.getByTestId('weather-dashboard')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '选择城市，当前城市：当前位置' }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('locate-error-dismiss'));
    await waitFor(() => expect(screen.queryByTestId('locate-error-banner')).not.toBeInTheDocument());

    // Non-Error rejection falls back to the generic Chinese message; it is dismissible too.
    locateMock.mockRejectedValueOnce('denied');
    fireEvent.click(screen.getByRole('button', { name: '定位当前位置' }));
    const fallbackBanner = await screen.findByTestId('locate-error-banner');
    expect(fallbackBanner).toHaveTextContent('定位失败，请稍后重试');
    fireEvent.click(screen.getByTestId('locate-error-dismiss'));
    await waitFor(() => expect(screen.queryByTestId('locate-error-banner')).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: '定位当前位置' })).toBeEnabled();
  });
});
