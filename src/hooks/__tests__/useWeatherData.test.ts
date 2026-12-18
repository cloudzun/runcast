import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { City, WeatherBundle } from '@/types';
import { DEFAULT_CITY, PRESET_CITIES } from '@/constants';

vi.mock('@/services', () => ({
  fetchWeatherBundle: vi.fn(),
}));

import { fetchWeatherBundle } from '@/services';
import { OVERVIEW_ERROR_MESSAGE, WEATHER_ERROR_FALLBACK, useWeatherData } from '@/hooks/useWeatherData';
import {
  makeBundle,
  makeCurrent,
  makeHourlySeries,
} from './fixtures';

const fetchMock = vi.mocked(fetchWeatherBundle);
const SHANGHAI: City = PRESET_CITIES[1];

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

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('useWeatherData — loading and engine overview', () => {
  it('starts in loading state and maps a successful bundle into overview state', async () => {
    const bundle = makeBundle();
    fetchMock.mockResolvedValue(bundle);

    const { result } = renderHook(() => useWeatherData(DEFAULT_CITY));

    expect(result.current.loading).toBe(true);
    expect(result.current.bundle).toBeNull();
    expect(result.current.overview).toBeNull();
    expect(result.current.error).toBeNull();
    expect(result.current.lastUpdatedAt).toBeNull();

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(DEFAULT_CITY, { forceRefresh: false });
    expect(result.current.bundle).toEqual(bundle);
    expect(result.current.error).toBeNull();
    expect(result.current.refreshing).toBe(false);
    expect(result.current.isStale).toBe(false);
    expect(result.current.airQualityAvailable).toBe(true);
    expect(result.current.lastUpdatedAt).toBe(bundle.fetchedAt);

    // evaluateRunOverview(bundle) is applied through useMemo.
    expect(result.current.overview).not.toBeNull();
    expect(result.current.overview?.currentScore.score).toBe(100);
    expect(result.current.overview?.next24Hours).toHaveLength(24);
    expect(result.current.overview?.bestWindows.length).toBeGreaterThan(0);
    expect(result.current.overview?.dailyAssessments).toHaveLength(3);
  });

  it('shows the Error.message when the first load fails and clears it after a successful retry', async () => {
    const failureMessage =
      '获取「北京」的天气数据失败：网络请求失败，且无可用本地缓存，请稍后重试';
    fetchMock.mockRejectedValueOnce(new Error(failureMessage));

    const { result } = renderHook(() => useWeatherData(DEFAULT_CITY));

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.bundle).toBeNull();
    expect(result.current.overview).toBeNull();
    expect(result.current.error).toBe(failureMessage);
    expect(result.current.refreshing).toBe(false);
    expect(result.current.lastUpdatedAt).toBeNull();

    const recovered = makeBundle({ fetchedAt: 1765000001234 });
    fetchMock.mockResolvedValueOnce(recovered);

    act(() => result.current.retry());

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.error).toBeNull();
    expect(result.current.bundle).toEqual(recovered);
    expect(result.current.lastUpdatedAt).toBe(1765000001234);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    // Retry without on-screen data uses the regular (cache-aware) read.
    expect(fetchMock).toHaveBeenLastCalledWith(DEFAULT_CITY, { forceRefresh: false });
  });

  it('falls back to a Chinese message when the rejection is not an Error with a message', async () => {
    fetchMock.mockRejectedValueOnce(new Error('   '));

    const { result } = renderHook(() => useWeatherData(DEFAULT_CITY));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBe(WEATHER_ERROR_FALLBACK);
  });

  it('converts a synchronous fetch throw into a handled error state', async () => {
    fetchMock.mockImplementationOnce(() => {
      throw new Error('同步异常');
    });

    const { result } = renderHook(() => useWeatherData(DEFAULT_CITY));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBe('同步异常');
    expect(result.current.bundle).toBeNull();
  });

  it('keeps an empty next24Hours from crashing: overview is still produced with empty arrays', async () => {
    const emptyHoursBundle = makeBundle({ hourly: [] });
    fetchMock.mockResolvedValue(emptyHoursBundle);
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const { result } = renderHook(() => useWeatherData(DEFAULT_CITY));

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.error).toBeNull();
    expect(result.current.bundle).toEqual(emptyHoursBundle);
    expect(result.current.overview).not.toBeNull();
    expect(result.current.overview?.next24Hours).toEqual([]);
    expect(result.current.overview?.bestWindows).toEqual([]);
    expect(result.current.overview?.allWindowsPoor).toBe(true);
    expect(result.current.overview?.dailyAssessments).toHaveLength(3);
    expect(errorSpy).not.toHaveBeenCalled();
    errorSpy.mockRestore();
  });
});

describe('useWeatherData — stale cache and AQI degradation flags', () => {
  it('exposes isStale / airQualityAvailable / lastUpdatedAt from the bundle', async () => {
    const hourly = makeHourlySeries(24).map((hour) => ({ ...hour, airQuality: null }));
    const degraded = makeBundle({
      fetchedAt: 1765000009876,
      fromStaleCache: true,
      airQualityAvailable: false,
      current: makeCurrent({ airQuality: null }),
      hourly,
    });
    fetchMock.mockResolvedValue(degraded);

    const { result } = renderHook(() => useWeatherData(DEFAULT_CITY));
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.bundle).toEqual(degraded);
    expect(result.current.isStale).toBe(true);
    expect(result.current.airQualityAvailable).toBe(false);
    expect(result.current.lastUpdatedAt).toBe(1765000009876);
    expect(result.current.error).toBeNull();
    // Missing AQI must not block the overview: score is computed with AQI penalty 0.
    expect(result.current.overview?.currentScore.score).toBe(100);
    expect(result.current.overview?.currentScore.safetyAlert).toBeNull();
  });
});

describe('useWeatherData — city switch and stale responses', () => {
  it('auto-loads on city switch and discards a late response for the previous city', async () => {
    const deferredOld = createDeferred<WeatherBundle>();
    const deferredNew = createDeferred<WeatherBundle>();
    const oldBundle = makeBundle({ city: DEFAULT_CITY, fetchedAt: 1000 });
    const newBundle = makeBundle({ city: SHANGHAI, fetchedAt: 2000 });

    fetchMock
      .mockReturnValueOnce(deferredOld.promise)
      .mockReturnValueOnce(deferredNew.promise);

    const { result, rerender } = renderHook(({ city }: { city: City }) => useWeatherData(city), {
      initialProps: { city: DEFAULT_CITY },
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);

    rerender({ city: SHANGHAI });

    // Even before the new request settles, the old city's data is no longer exposed.
    expect(result.current.loading).toBe(true);
    expect(result.current.bundle).toBeNull();
    expect(result.current.overview).toBeNull();
    expect(result.current.lastUpdatedAt).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenLastCalledWith(SHANGHAI, { forceRefresh: false });

    // The previous city's response arrives late and is dropped.
    await act(async () => {
      deferredOld.resolve(oldBundle);
      await deferredOld.promise;
    });
    expect(result.current.bundle).toBeNull();
    expect(result.current.loading).toBe(true);

    await act(async () => {
      deferredNew.resolve(newBundle);
      await deferredNew.promise;
    });

    expect(result.current.bundle).toEqual(newBundle);
    expect(result.current.bundle?.city.id).toBe(SHANGHAI.id);
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
    expect(result.current.lastUpdatedAt).toBe(2000);
  });

  it('drops an older response when the request sequence advances (unmount safety)', async () => {
    const deferred = createDeferred<WeatherBundle>();
    fetchMock.mockReturnValueOnce(deferred.promise);

    const { unmount } = renderHook(() => useWeatherData(DEFAULT_CITY));
    unmount();

    // Resolving after unmount must not throw or produce an unhandled rejection.
    await act(async () => {
      deferred.resolve(makeBundle());
      await deferred.promise;
      await Promise.resolve();
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('useWeatherData — refresh / retry', () => {
  it('refresh forces a network read, keeps existing data visible and drops the older of repeated refreshes', async () => {
    const initial = makeBundle({ fetchedAt: 1000 });
    fetchMock.mockResolvedValueOnce(initial);

    const { result } = renderHook(() => useWeatherData(DEFAULT_CITY));
    await waitFor(() => expect(result.current.loading).toBe(false));

    const deferredFirst = createDeferred<WeatherBundle>();
    const deferredSecond = createDeferred<WeatherBundle>();
    const firstRefresh = makeBundle({ fetchedAt: 2000 });
    const secondRefresh = makeBundle({ fetchedAt: 3000 });
    fetchMock
      .mockReturnValueOnce(deferredFirst.promise)
      .mockReturnValueOnce(deferredSecond.promise);

    act(() => result.current.refresh());
    expect(result.current.refreshing).toBe(true);
    expect(result.current.loading).toBe(false);
    expect(result.current.bundle).toEqual(initial);
    expect(fetchMock).toHaveBeenLastCalledWith(DEFAULT_CITY, { forceRefresh: true });

    // A second refresh while the first is still pending supersedes it.
    act(() => result.current.refresh());
    expect(result.current.refreshing).toBe(true);
    expect(fetchMock).toHaveBeenLastCalledWith(DEFAULT_CITY, { forceRefresh: true });

    await act(async () => {
      deferredFirst.resolve(firstRefresh);
      await deferredFirst.promise;
    });
    // The first (now stale) refresh response is ignored.
    expect(result.current.bundle).toEqual(initial);
    expect(result.current.refreshing).toBe(true);
    expect(result.current.lastUpdatedAt).toBe(1000);

    await act(async () => {
      deferredSecond.resolve(secondRefresh);
      await deferredSecond.promise;
    });
    expect(result.current.bundle).toEqual(secondRefresh);
    expect(result.current.refreshing).toBe(false);
    expect(result.current.loading).toBe(false);
    expect(result.current.lastUpdatedAt).toBe(3000);
  });

  it('keeps the previous data and shows the error when a refresh fails, then recovers via retry', async () => {
    const initial = makeBundle({ fetchedAt: 1000 });
    fetchMock.mockResolvedValueOnce(initial);

    const { result } = renderHook(() => useWeatherData(DEFAULT_CITY));
    await waitFor(() => expect(result.current.loading).toBe(false));
    const initialOverview = result.current.overview;

    fetchMock.mockRejectedValueOnce(new Error('网络请求超时，请稍后重试'));

    act(() => result.current.refresh());
    await waitFor(() => expect(result.current.refreshing).toBe(false));

    expect(result.current.error).toBe('网络请求超时，请稍后重试');
    expect(result.current.bundle).toEqual(initial);
    expect(result.current.overview).toBe(initialOverview);
    expect(result.current.loading).toBe(false);
    expect(result.current.lastUpdatedAt).toBe(1000);

    const recovered = makeBundle({ fetchedAt: 5000 });
    fetchMock.mockResolvedValueOnce(recovered);

    act(() => result.current.retry());
    await waitFor(() => expect(result.current.error).toBeNull());

    expect(result.current.bundle).toEqual(recovered);
    expect(result.current.lastUpdatedAt).toBe(5000);
    // Retry with on-screen data goes back to the network (forceRefresh).
    expect(fetchMock).toHaveBeenLastCalledWith(DEFAULT_CITY, { forceRefresh: true });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('surfaces a compute failure as an error message instead of throwing during render', async () => {
    const broken = makeBundle();
    // Simulate a bundle whose daily payload makes the pure engine throw.
    broken.daily = undefined as unknown as WeatherBundle['daily'];
    fetchMock.mockResolvedValue(broken);

    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { result } = renderHook(() => useWeatherData(DEFAULT_CITY));

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.error).toBe(OVERVIEW_ERROR_MESSAGE);
    expect(result.current.overview).toBeNull();
    expect(errorSpy).not.toHaveBeenCalled();
    errorSpy.mockRestore();
  });
});
