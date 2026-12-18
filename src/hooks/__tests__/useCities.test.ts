import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { City } from '@/types';
import { DEFAULT_CITY, PRESET_CITIES } from '@/constants';

vi.mock('@/services', () => ({
  MAX_FAVORITES: 8,
  getCurrentPositionCity: vi.fn(),
  loadFavorites: vi.fn(),
  loadLastCity: vi.fn(),
  saveFavorites: vi.fn(),
  saveLastCity: vi.fn(),
  searchCities: vi.fn(),
}));

import {
  getCurrentPositionCity,
  loadFavorites,
  loadLastCity,
  saveFavorites,
  saveLastCity,
  searchCities,
} from '@/services';
import {
  FAVORITE_LIMIT_MESSAGE,
  FAVORITE_SAVE_ERROR_MESSAGE,
  LOCATE_ERROR_FALLBACK,
  useCities,
} from '@/hooks/useCities';

const loadLastCityMock = vi.mocked(loadLastCity);
const loadFavoritesMock = vi.mocked(loadFavorites);
const saveLastCityMock = vi.mocked(saveLastCity);
const saveFavoritesMock = vi.mocked(saveFavorites);
const searchCitiesMock = vi.mocked(searchCities);
const getCurrentPositionCityMock = vi.mocked(getCurrentPositionCity);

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

const LOCATED_CITY: City = {
  id: 'coord:39.90_116.41',
  name: '当前位置',
  country: '当前定位',
  latitude: 39.9,
  longitude: 116.41,
};

const QINGDAO: City = {
  id: 'geo:1816670',
  name: '青岛',
  admin1: '山东省',
  country: '中国',
  latitude: 36.0667,
  longitude: 120.3833,
};

beforeEach(() => {
  vi.clearAllMocks();
  loadLastCityMock.mockReturnValue(null);
  loadFavoritesMock.mockReturnValue([]);
  saveLastCityMock.mockReturnValue(true);
  saveFavoritesMock.mockReturnValue(true);
  searchCitiesMock.mockResolvedValue([]);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('useCities — initial city and favorites', () => {
  it('falls back to DEFAULT_CITY when there is no valid persisted last city', () => {
    const { result } = renderHook(() => useCities());

    expect(result.current.currentCity).toEqual(DEFAULT_CITY);
    expect(result.current.favorites).toEqual([]);
    expect(result.current.isFavorite).toBe(false);
    expect(result.current.isLocating).toBe(false);
    expect(result.current.locateError).toBeNull();
    expect(loadLastCityMock).toHaveBeenCalledTimes(1);
    expect(loadFavoritesMock).toHaveBeenCalledTimes(1);
  });

  it('uses a valid persisted last city and loads persisted favorites', () => {
    loadLastCityMock.mockReturnValue(SHANGHAI);
    loadFavoritesMock.mockReturnValue([DEFAULT_CITY, SHANGHAI]);

    const { result } = renderHook(() => useCities());

    expect(result.current.currentCity).toEqual(SHANGHAI);
    expect(result.current.favorites).toEqual([DEFAULT_CITY, SHANGHAI]);
    expect(result.current.isFavorite).toBe(true);
  });

  it('ignores malformed persisted cities and deduplicates favorites', () => {
    loadLastCityMock.mockReturnValue({ ...DEFAULT_CITY, id: '', latitude: Number.NaN });
    loadFavoritesMock.mockReturnValue([
      { ...DEFAULT_CITY, id: '' },
      { ...DEFAULT_CITY, latitude: Number.NaN },
      SHANGHAI,
      SHANGHAI,
    ]);

    const { result } = renderHook(() => useCities());

    expect(result.current.currentCity).toEqual(DEFAULT_CITY);
    expect(result.current.favorites).toEqual([SHANGHAI]);
    expect(result.current.isFavorite).toBe(false);
  });
});

describe('useCities — selectCity and favorites persistence', () => {
  it('selectCity switches the current city, persists it and updates isFavorite', () => {
    loadFavoritesMock.mockReturnValue([SHANGHAI]);
    const { result } = renderHook(() => useCities());

    expect(result.current.isFavorite).toBe(false);

    act(() => result.current.selectCity(SHANGHAI));

    expect(result.current.currentCity).toEqual(SHANGHAI);
    expect(saveLastCityMock).toHaveBeenCalledTimes(1);
    expect(saveLastCityMock).toHaveBeenCalledWith(SHANGHAI);
    expect(result.current.isFavorite).toBe(true);
  });

  it('toggleFavorite adds then removes a city and persists each change via saveFavorites', () => {
    const { result } = renderHook(() => useCities());

    act(() => result.current.toggleFavorite(DEFAULT_CITY));
    expect(result.current.favorites).toEqual([DEFAULT_CITY]);
    expect(saveFavoritesMock).toHaveBeenLastCalledWith([DEFAULT_CITY]);
    expect(result.current.isFavorite).toBe(true);

    act(() => result.current.toggleFavorite(SHANGHAI));
    expect(result.current.favorites).toEqual([DEFAULT_CITY, SHANGHAI]);
    expect(saveFavoritesMock).toHaveBeenLastCalledWith([DEFAULT_CITY, SHANGHAI]);

    act(() => result.current.toggleFavorite(DEFAULT_CITY));
    expect(result.current.favorites).toEqual([SHANGHAI]);
    expect(saveFavoritesMock).toHaveBeenLastCalledWith([SHANGHAI]);
    expect(result.current.isFavorite).toBe(false);
  });

  it('caps favorites at 8: adding a 9th is rejected with a displayable notice', () => {
    loadFavoritesMock.mockReturnValue([...PRESET_CITIES]);
    const { result } = renderHook(() => useCities());

    expect(result.current.favorites).toHaveLength(8);
    expect(result.current.isFavorite).toBe(true);

    act(() => result.current.toggleFavorite(QINGDAO));

    expect(result.current.favorites).toHaveLength(8);
    expect(result.current.favorites.some((city) => city.id === QINGDAO.id)).toBe(false);
    expect(saveFavoritesMock).not.toHaveBeenCalled();
    expect(result.current.favoriteError).toBe(FAVORITE_LIMIT_MESSAGE);

    act(() => result.current.clearFavoriteError());
    expect(result.current.favoriteError).toBeNull();

    // Removing one frees a slot for the new city.
    act(() => result.current.toggleFavorite(DEFAULT_CITY));
    expect(result.current.favorites).toHaveLength(7);

    act(() => result.current.toggleFavorite(QINGDAO));
    expect(result.current.favorites).toHaveLength(8);
    expect(result.current.favorites.some((city) => city.id === QINGDAO.id)).toBe(true);
    expect(result.current.favoriteError).toBeNull();
  });

  it('keeps the in-memory change but exposes a notice when storage refuses the write', () => {
    saveFavoritesMock.mockReturnValueOnce(false);
    const { result } = renderHook(() => useCities());

    act(() => result.current.toggleFavorite(DEFAULT_CITY));

    expect(result.current.favorites).toEqual([DEFAULT_CITY]);
    expect(result.current.favoriteError).toBe(FAVORITE_SAVE_ERROR_MESSAGE);
  });
});

describe('useCities — searchCities pass-through', () => {
  it('forwards queries directly to the service without debounce and returns its result', async () => {
    searchCitiesMock.mockResolvedValue([QINGDAO]);
    const { result } = renderHook(() => useCities());

    const first = result.current.searchCities('青岛');
    const second = result.current.searchCities('Qingdao');

    // Two calls in the same tick reach the service immediately (no timers involved).
    expect(searchCitiesMock).toHaveBeenCalledTimes(2);
    expect(searchCitiesMock).toHaveBeenNthCalledWith(1, '青岛');
    expect(searchCitiesMock).toHaveBeenNthCalledWith(2, 'Qingdao');
    await expect(first).resolves.toEqual([QINGDAO]);
    await expect(second).resolves.toEqual([QINGDAO]);
  });

  it('passes a rejection through unchanged so CityManager can show error.message', async () => {
    const failure = new Error('城市搜索失败，请检查网络后重试');
    searchCitiesMock.mockRejectedValueOnce(failure);
    const { result } = renderHook(() => useCities());

    await expect(result.current.searchCities('青岛')).rejects.toBe(failure);
    expect(searchCitiesMock).toHaveBeenCalledWith('青岛');
  });
});

describe('useCities — geolocation', () => {
  it('locateMe exposes isLocating, switches to the located city and persists it', async () => {
    const deferred = createDeferred<City>();
    getCurrentPositionCityMock.mockReturnValue(deferred.promise);
    const { result } = renderHook(() => useCities());

    let pending!: Promise<void>;
    act(() => {
      pending = result.current.locateMe();
    });
    expect(result.current.isLocating).toBe(true);

    // A second call while a request is pending is ignored.
    await act(async () => {
      await result.current.locateMe();
    });
    expect(getCurrentPositionCityMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      deferred.resolve(LOCATED_CITY);
      await pending;
    });

    expect(result.current.currentCity).toEqual(LOCATED_CITY);
    expect(saveLastCityMock).toHaveBeenCalledWith(LOCATED_CITY);
    expect(result.current.isLocating).toBe(false);
    expect(result.current.locateError).toBeNull();
  });

  it('exposes the geolocation Chinese error message via locateError and can clear it', async () => {
    const message = '定位权限被拒绝，请在浏览器设置中允许定位后重试';
    getCurrentPositionCityMock.mockRejectedValue(new Error(message));
    const { result } = renderHook(() => useCities());

    await act(async () => {
      await result.current.locateMe();
    });

    expect(result.current.locateError).toBe(message);
    expect(result.current.isLocating).toBe(false);
    expect(result.current.currentCity).toEqual(DEFAULT_CITY);
    expect(saveLastCityMock).not.toHaveBeenCalled();

    act(() => result.current.clearLocateError());
    expect(result.current.locateError).toBeNull();
  });

  it('falls back to a Chinese message when geolocation rejects with a non-Error value', async () => {
    getCurrentPositionCityMock.mockRejectedValueOnce('unexpected');
    const { result } = renderHook(() => useCities());

    await act(async () => {
      await result.current.locateMe();
    });

    expect(result.current.locateError).toBe(LOCATE_ERROR_FALLBACK);
    expect(result.current.isLocating).toBe(false);
  });

  it('selecting a city cancels an in-flight location so a late result cannot override it', async () => {
    const deferred = createDeferred<City>();
    getCurrentPositionCityMock.mockReturnValue(deferred.promise);
    const { result } = renderHook(() => useCities());

    let pending!: Promise<void>;
    act(() => {
      pending = result.current.locateMe();
    });
    expect(result.current.isLocating).toBe(true);

    act(() => result.current.selectCity(SHANGHAI));
    expect(result.current.isLocating).toBe(false);
    expect(result.current.currentCity).toEqual(SHANGHAI);

    await act(async () => {
      deferred.resolve(LOCATED_CITY);
      await pending;
    });

    expect(result.current.currentCity).toEqual(SHANGHAI);
    expect(saveLastCityMock).toHaveBeenCalledTimes(1);
    expect(saveLastCityMock).toHaveBeenCalledWith(SHANGHAI);
    expect(result.current.locateError).toBeNull();
  });
});
