import { useCallback, useEffect, useRef, useState } from 'react';
import type { City } from '@/types';
import { DEFAULT_CITY } from '@/constants';
import {
  MAX_FAVORITES,
  getCurrentPositionCity,
  loadFavorites,
  loadLastCity,
  saveFavorites,
  saveLastCity,
  searchCities as searchCitiesService,
} from '@/services';

/** Favorites cap (service constant, with a local fallback so partial mocks cannot break the hook). */
const FAVORITE_CAP =
  typeof MAX_FAVORITES === 'number' && Number.isFinite(MAX_FAVORITES) && MAX_FAVORITES > 0
    ? MAX_FAVORITES
    : 8;

/** Fallback message when geolocation rejects with a non-Error / empty message. */
export const LOCATE_ERROR_FALLBACK = '定位失败，请稍后重试';
/** Message shown when the favorites list is already full. */
export const FAVORITE_LIMIT_MESSAGE = `最多收藏 ${FAVORITE_CAP} 个城市，请先取消一个收藏后再试`;
/** Non-blocking notice when the in-memory favorites changed but storage refused the write. */
export const FAVORITE_SAVE_ERROR_MESSAGE = '收藏已更新，但本地保存失败，刷新页面后可能无法保留';

export interface UseCitiesResult {
  /** Currently active city (valid persisted last city, otherwise DEFAULT_CITY). */
  currentCity: City;
  /** Favorite cities (deduplicated, at most MAX_FAVORITES = 8). */
  favorites: City[];
  /** Whether the current city is in the favorites list. */
  isFavorite: boolean;
  /** True while a browser geolocation request is pending. */
  isLocating: boolean;
  /** Displayable Chinese error from the most recent location attempt, or null. */
  locateError: string | null;
  /** Displayable notice about the favorites list (limit reached / storage failure), or null. */
  favoriteError: string | null;
  /** Switch the current city and persist it as the last selected city. */
  selectCity: (city: City) => void;
  /** Add / remove a city from favorites and persist the list. */
  toggleFavorite: (city: City) => void;
  /** Resolve the browser location, switch to it and persist it. Never rejects. */
  locateMe: () => Promise<void>;
  /** Dismiss the location error banner. */
  clearLocateError: () => void;
  /** Dismiss the favorites notice. */
  clearFavoriteError: () => void;
  /** Direct pass-through of the service search (no debounce here; CityManager debounces). */
  searchCities: (query: string) => Promise<City[]>;
}

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Defensive runtime check for a persisted / located city before trusting it. */
function isUsableCity(value: unknown): value is City {
  if (!isRecord(value)) return false;
  if (typeof value.id !== 'string' || value.id.trim().length === 0) return false;
  if (typeof value.name !== 'string' || value.name.trim().length === 0) return false;
  if (typeof value.latitude !== 'number' || !Number.isFinite(value.latitude)) return false;
  if (typeof value.longitude !== 'number' || !Number.isFinite(value.longitude)) return false;
  return true;
}

function readInitialCity(): City {
  const lastCity = loadLastCity();
  return isUsableCity(lastCity) ? lastCity : DEFAULT_CITY;
}

function readInitialFavorites(): City[] {
  const loaded = loadFavorites();
  if (!Array.isArray(loaded)) return [];
  const seen = new Set<string>();
  const result: City[] = [];
  for (const item of loaded) {
    if (!isUsableCity(item) || seen.has(item.id)) continue;
    seen.add(item.id);
    result.push(item);
    if (result.length >= FAVORITE_CAP) break;
  }
  return result;
}

function toLocateErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim().length > 0) return error.message;
  return LOCATE_ERROR_FALLBACK;
}

function callSearchCities(query: string): Promise<City[]> {
  // Pass the service promise (and any rejection) through untouched: CityManager owns
  // debounce, loading / empty / error UI and reads `error.message` directly.
  try {
    return searchCitiesService(query);
  } catch (error) {
    return Promise.reject(error);
  }
}

/**
 * City orchestration hook (T-005):
 * - current city: last persisted city when valid, otherwise DEFAULT_CITY;
 *   every switch (selection or successful geolocation) is persisted via saveLastCity;
 * - favorites: loaded from storage, toggled and persisted via saveFavorites (cap 8);
 * - search: a direct pass-through of `searchCities` with no extra debounce;
 * - geolocation: exposes `isLocating` and a displayable Chinese `locateError`.
 */
export function useCities(): UseCitiesResult {
  const [currentCity, setCurrentCity] = useState<City>(readInitialCity);
  const [favorites, setFavorites] = useState<City[]>(readInitialFavorites);
  const [isLocating, setIsLocating] = useState(false);
  const [locateError, setLocateError] = useState<string | null>(null);
  const [favoriteError, setFavoriteError] = useState<string | null>(null);

  const favoritesRef = useRef(favorites);
  favoritesRef.current = favorites;

  const locatingRef = useRef(false);
  const locateSeqRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      // Any in-flight geolocation response is now obsolete; it must not switch city
      // or touch state after unmount.
      locateSeqRef.current += 1;
      locatingRef.current = false;
    };
  }, []);

  const selectCity = useCallback((city: City) => {
    if (!isUsableCity(city)) return;
    // Selecting a city while a location request is pending cancels that request so
    // a late geolocation result cannot override the user's explicit choice.
    locateSeqRef.current += 1;
    locatingRef.current = false;
    setIsLocating(false);
    setLocateError(null);
    setCurrentCity(city);
    saveLastCity(city);
  }, []);

  const toggleFavorite = useCallback((city: City) => {
    if (!isUsableCity(city)) return;
    const prev = favoritesRef.current;
    const exists = prev.some((item) => item.id === city.id);

    if (!exists && prev.length >= FAVORITE_CAP) {
      setFavoriteError(FAVORITE_LIMIT_MESSAGE);
      return;
    }

    const next = exists ? prev.filter((item) => item.id !== city.id) : [...prev, city];
    favoritesRef.current = next;
    setFavorites(next);

    const saved = saveFavorites(next);
    setFavoriteError(saved ? null : FAVORITE_SAVE_ERROR_MESSAGE);
  }, []);

  const locateMe = useCallback(async (): Promise<void> => {
    if (locatingRef.current) return;
    locatingRef.current = true;
    const seq = ++locateSeqRef.current;
    setIsLocating(true);
    setLocateError(null);

    try {
      const city = await getCurrentPositionCity();
      if (!mountedRef.current || seq !== locateSeqRef.current) return;
      if (!isUsableCity(city)) {
        setLocateError(LOCATE_ERROR_FALLBACK);
        return;
      }
      setCurrentCity(city);
      saveLastCity(city);
      setLocateError(null);
    } catch (error) {
      if (!mountedRef.current || seq !== locateSeqRef.current) return;
      setLocateError(toLocateErrorMessage(error));
    } finally {
      if (seq === locateSeqRef.current) {
        locatingRef.current = false;
        if (mountedRef.current) setIsLocating(false);
      }
    }
  }, []);

  const clearLocateError = useCallback(() => setLocateError(null), []);
  const clearFavoriteError = useCallback(() => setFavoriteError(null), []);
  const searchCities = useCallback((query: string) => callSearchCities(query), []);

  const isFavorite = favorites.some((item) => item.id === currentCity.id);

  return {
    currentCity,
    favorites,
    isFavorite,
    isLocating,
    locateError,
    favoriteError,
    selectCity,
    toggleFavorite,
    locateMe,
    clearLocateError,
    clearFavoriteError,
    searchCities,
  };
}
