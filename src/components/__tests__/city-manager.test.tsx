import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { City } from '@/types';
import { DEFAULT_CITY, PRESET_CITIES } from '@/constants';
import { CityManager, type CityManagerProps } from '@/components';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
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

function setup(overrides: Partial<CityManagerProps> = {}) {
  const props: CityManagerProps = {
    currentCity: DEFAULT_CITY,
    favorites: [DEFAULT_CITY, PRESET_CITIES[1]],
    presetCities: PRESET_CITIES,
    isFavorite: true,
    isLocating: false,
    isRefreshing: false,
    lastUpdatedAt: new Date(2026, 11, 18, 14, 5).getTime(),
    onSelectCity: vi.fn(),
    onToggleFavorite: vi.fn(),
    onLocateMe: vi.fn(),
    onRefresh: vi.fn(),
    onSearchCities: vi.fn(async () => [] as City[]),
    ...overrides,
  };
  const view = render(<CityManager {...props} />);
  return { ...view, props };
}

function openSearch(): HTMLElement {
  fireEvent.click(screen.getByRole('button', { name: /选择城市/ }));
  return screen.getByRole('dialog', { name: '搜索城市' });
}

function getSearchInput(): HTMLElement {
  return screen.getByRole('searchbox', { name: '搜索城市' });
}

const qingdao: City = {
  id: 'geo:1816670',
  name: '青岛',
  admin1: '山东省',
  country: '中国',
  countryCode: 'CN',
  latitude: 36.0667,
  longitude: 120.3833,
};

describe('CityManager header and controlled actions', () => {
  it('renders the sticky header, updated label and favorite chips, and forwards every callback', () => {
    const { props } = setup();

    const header = screen.getByRole('banner');
    expect(header).toHaveClass('sticky', 'top-0');
    expect(within(header).getByText(/RunCast/)).toBeInTheDocument();
    expect(within(header).getByText('跑者天气')).toBeInTheDocument();
    expect(within(header).getByText('14:05 更新')).toBeInTheDocument();

    const chipList = within(header).getByRole('list', { name: '收藏城市快捷切换' });
    const beijingChip = within(chipList).getByRole('button', { name: /北京/ });
    expect(beijingChip).toHaveAttribute('aria-current', 'true');
    expect(within(chipList).getByRole('button', { name: '上海' })).toBeInTheDocument();
    fireEvent.click(within(chipList).getByRole('button', { name: '上海' }));
    expect(props.onSelectCity).toHaveBeenCalledWith(PRESET_CITIES[1]);

    fireEvent.click(within(header).getByRole('button', { name: '定位当前位置' }));
    expect(props.onLocateMe).toHaveBeenCalledTimes(1);

    fireEvent.click(within(header).getByRole('button', { name: '取消收藏当前城市' }));
    expect(props.onToggleFavorite).toHaveBeenCalledWith(DEFAULT_CITY);

    fireEvent.click(within(header).getByRole('button', { name: '刷新天气' }));
    expect(props.onRefresh).toHaveBeenCalledTimes(1);

    const cityButton = within(header).getByRole('button', { name: /选择城市/ });
    expect(cityButton).toHaveAttribute('aria-haspopup', 'dialog');
    expect(cityButton).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(cityButton);
    expect(cityButton).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('dialog', { name: '搜索城市' })).toBeInTheDocument();
  });

  it('disables locate/refresh with spinners while busy, reflects favorite state, and hides empty favorites', () => {
    const { props, rerender } = setup({
      favorites: [],
      isFavorite: false,
      isLocating: true,
      isRefreshing: true,
      lastUpdatedAt: null,
    });

    expect(screen.queryByRole('list', { name: '收藏城市快捷切换' })).not.toBeInTheDocument();
    expect(screen.getByText('尚未更新')).toBeInTheDocument();

    const locate = screen.getByRole('button', { name: '定位当前位置' });
    const refresh = screen.getByRole('button', { name: '刷新天气' });
    expect(locate).toBeDisabled();
    expect(refresh).toBeDisabled();
    expect(locate.querySelector('.animate-spin')).not.toBeNull();
    expect(refresh.querySelector('.animate-spin')).not.toBeNull();

    const favorite = screen.getByRole('button', { name: '收藏当前城市' });
    expect(favorite).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(favorite);
    expect(props.onToggleFavorite).toHaveBeenCalledWith(DEFAULT_CITY);

    rerender(
      <CityManager
        {...props}
        favorites={[DEFAULT_CITY]}
        isFavorite
        isLocating={false}
        isRefreshing={false}
        lastUpdatedAt={new Date(2026, 0, 2, 9, 7).getTime()}
      />,
    );
    expect(screen.getByRole('button', { name: '取消收藏当前城市' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('09:07 更新')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '定位当前位置' })).toBeEnabled();
    expect(screen.getByRole('button', { name: '刷新天气' })).toBeEnabled();
  });
});

describe('CityManager search dialog accessibility', () => {
  it('autofocuses the input, closes on Escape / close button / overlay, and ignores inner clicks', () => {
    setup();
    const dialog = openSearch();
    const input = getSearchInput();
    expect(input).toHaveFocus();
    expect(within(dialog).getByRole('heading', { name: '搜索城市' })).toBeInTheDocument();
    expect(dialog).toHaveAttribute('aria-modal', 'true');

    // Clicking inside the dialog body must not close it.
    fireEvent.click(within(dialog).getByRole('heading', { name: '搜索城市' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: '关闭城市搜索' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    openSearch();
    expect(getSearchInput()).toHaveFocus();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    openSearch();
    const overlay = screen.getByRole('dialog').parentElement as HTMLElement;
    fireEvent.click(overlay);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    openSearch();
    fireEvent.keyDown(document, { key: 'Enter' });
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('renders eight hot city shortcuts from presetCities (or the constant fallback) and selects with one click', () => {
    const onSelectCity = vi.fn();
    setup({ onSelectCity, presetCities: [] });
    openSearch();

    const hotList = screen.getByRole('list', { name: '热门城市快捷选择' });
    expect(within(hotList).getAllByRole('listitem')).toHaveLength(8);
    expect(within(hotList).getByRole('button', { name: /南京/ })).toBeInTheDocument();
    expect(within(hotList).getByRole('button', { name: /北京/ })).toHaveAttribute('aria-current', 'true');

    fireEvent.click(within(hotList).getByRole('button', { name: '上海' }));
    expect(onSelectCity).toHaveBeenCalledTimes(1);
    expect(onSelectCity).toHaveBeenCalledWith(PRESET_CITIES[1]);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('CityManager debounced search', () => {
  it('waits 300ms, trims the query, skips queries shorter than 2 chars, shows loading and renders candidate details', async () => {
    vi.useFakeTimers();
    const onSearchCities = vi.fn(async () => [qingdao]);
    const onSelectCity = vi.fn();
    setup({ onSearchCities, onSelectCity });
    openSearch();
    const input = getSearchInput();

    fireEvent.change(input, { target: { value: ' 青 ' } });
    expect(screen.getByText('再输入至少 1 个字符即可开始搜索。')).toBeInTheDocument();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    expect(onSearchCities).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: '  青岛  ' } });
    expect(screen.getByRole('status')).toHaveTextContent('正在搜索城市');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(299);
    });
    expect(onSearchCities).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    await act(async () => {
      await Promise.resolve();
    });
    expect(onSearchCities).toHaveBeenCalledTimes(1);
    expect(onSearchCities).toHaveBeenCalledWith('青岛');

    const resultList = screen.getByRole('list', { name: '城市搜索结果' });
    expect(within(resultList).getByText('青岛')).toBeInTheDocument();
    expect(within(resultList).getByText('山东省 · 中国')).toBeInTheDocument();
    expect(within(resultList).getByText('36.07°N · 120.38°E')).toBeInTheDocument();
    expect(screen.queryByText('未找到匹配的城市')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    fireEvent.click(within(resultList).getByRole('button'));
    expect(onSelectCity).toHaveBeenCalledTimes(1);
    expect(onSelectCity).toHaveBeenCalledWith(qingdao);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('discards stale responses after the query changes', async () => {
    vi.useFakeTimers();
    const firstResponse = createDeferred<City[]>();
    const secondResponse = createDeferred<City[]>();
    const onSearchCities = vi
      .fn()
      .mockReturnValueOnce(firstResponse.promise)
      .mockReturnValueOnce(secondResponse.promise);
    setup({ onSearchCities });
    openSearch();
    const input = getSearchInput();

    fireEvent.change(input, { target: { value: '青岛' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    expect(onSearchCities).toHaveBeenNthCalledWith(1, '青岛');

    fireEvent.change(input, { target: { value: '上海' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    expect(onSearchCities).toHaveBeenNthCalledWith(2, '上海');

    const shanghai: City = {
      id: 'geo:1796236',
      name: '上海',
      admin1: '上海市',
      country: '中国',
      latitude: 31.23,
      longitude: 121.47,
    };

    // Newer response arrives first and is rendered.
    await act(async () => {
      secondResponse.resolve([shanghai]);
      await Promise.resolve();
    });
    await act(async () => {
      await Promise.resolve();
    });
    let resultList = screen.getByRole('list', { name: '城市搜索结果' });
    expect(within(resultList).getByText('上海')).toBeInTheDocument();

    // Older response arrives later and must be ignored.
    await act(async () => {
      firstResponse.resolve([qingdao]);
      await Promise.resolve();
    });
    await act(async () => {
      await Promise.resolve();
    });
    resultList = screen.getByRole('list', { name: '城市搜索结果' });
    expect(within(resultList).getByText('上海')).toBeInTheDocument();
    expect(within(resultList).queryByText('青岛')).not.toBeInTheDocument();
  });

  it('shows loading then error.message for rejected searches, with a fallback for non-Error rejections', async () => {
    vi.useFakeTimers();
    const onSearchCities = vi
      .fn()
      .mockRejectedValueOnce(new Error('城市搜索失败，请检查网络后重试'))
      .mockRejectedValueOnce(new Error('服务暂时不可用，请稍后再试'))
      .mockRejectedValueOnce('not an error');
    setup({ onSearchCities });
    openSearch();
    const input = getSearchInput();

    fireEvent.change(input, { target: { value: '青岛' } });
    expect(screen.getByRole('status')).toHaveTextContent('正在搜索城市');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.getByRole('alert')).toHaveTextContent('城市搜索失败，请检查网络后重试');
    expect(screen.queryByRole('list', { name: '城市搜索结果' })).not.toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    fireEvent.change(input, { target: { value: '上海' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.getByRole('alert')).toHaveTextContent('服务暂时不可用，请稍后再试');

    fireEvent.change(input, { target: { value: 'Atlantis' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.getByRole('alert')).toHaveTextContent('城市搜索失败，请检查网络后重试');
  });

  it('shows the empty-results state when the search resolves with no cities', async () => {
    vi.useFakeTimers();
    const onSearchCities = vi.fn(async () => [] as City[]);
    setup({ onSearchCities });
    openSearch();
    fireEvent.change(getSearchInput(), { target: { value: 'Atlantis' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(300);
    });
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.getByText('未找到匹配的城市')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: '城市搜索结果' })).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('traps Tab / Shift+Tab focus inside the search dialog and uses 44px touch targets for header actions', () => {
    setup();
    expect(screen.getByRole('button', { name: '定位当前位置' })).toHaveClass('h-11', 'w-11');
    expect(screen.getByRole('button', { name: '刷新天气' })).toHaveClass('h-11', 'w-11');

    openSearch();
    const dialog = screen.getByRole('dialog');
    const closeButton = within(dialog).getByRole('button', { name: '关闭城市搜索' });
    const allButtons = within(dialog).getAllByRole('button');
    const lastButton = allButtons[allButtons.length - 1];

    lastButton.focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(document.activeElement).toBe(closeButton);

    closeButton.focus();
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(lastButton);
  });
});
