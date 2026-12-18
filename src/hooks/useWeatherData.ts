import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { City, RunOverview, WeatherBundle } from '@/types';
import { evaluateRunOverview } from '@/engine';
import { fetchWeatherBundle } from '@/services';

/** Generic Chinese fallback when the thrown value is not an Error with a message. */
export const WEATHER_ERROR_FALLBACK = '加载失败，请重试';
/** Shown when a bundle was fetched but the pure engine could not evaluate it. */
export const OVERVIEW_ERROR_MESSAGE = '天气数据解析失败，请稍后重试';

export interface UseWeatherDataResult {
  /** Latest WeatherBundle for the current city (null while loading / after a failed first load). */
  bundle: WeatherBundle | null;
  /** `useMemo(evaluateRunOverview(bundle))` result (null when there is no valid bundle). */
  overview: RunOverview | null;
  /** True while the first load / a city switch load is in flight (no data yet → skeleton). */
  loading: boolean;
  /** True while refreshing with existing data still on screen. */
  refreshing: boolean;
  /** Displayable Chinese error from the latest failed request (or engine evaluation). */
  error: string | null;
  /** True when the bundle is a degraded stale-cache fallback. */
  isStale: boolean;
  /** False when the Air Quality API degraded (null / undefined bundle is treated as available). */
  airQualityAvailable: boolean;
  /** Last successful fetch timestamp in milliseconds (`bundle.fetchedAt`), or null. */
  lastUpdatedAt: number | null;
  /** Force a network refresh; keeps existing data visible while loading. */
  refresh: () => void;
  /** Retry after a failure (uses cached data when no data is on screen yet, forced refresh otherwise). */
  retry: () => void;
}

interface WeatherState {
  /** Identity (id + coordinates + timezone) of the city this state belongs to. */
  cityKey: string;
  bundle: WeatherBundle | null;
  loading: boolean;
  refreshing: boolean;
  fetchError: string | null;
}

function cityKeyOf(city: City): string {
  return [city.id, city.latitude, city.longitude, city.timezone ?? ''].join('|');
}

function toErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim().length > 0) return error.message;
  return WEATHER_ERROR_FALLBACK;
}

/**
 * Weather orchestration hook (T-005):
 * - loads `fetchWeatherBundle(city, { forceRefresh })` automatically on mount and whenever
 *   the city changes;
 * - derives `RunOverview` from the bundle with a memoised pure `evaluateRunOverview(bundle)`;
 * - tracks loading / refreshing / error / stale-cache / AQI-degraded states;
 * - drops stale responses with a monotonically increasing request sequence: switching city or
 *   refreshing again invalidates every older in-flight request;
 * - never throws / leaks an unhandled rejection (both handlers are always attached).
 */
export function useWeatherData(city: City): UseWeatherDataResult {
  const currentCityKey = cityKeyOf(city);
  const cityRef = useRef(city);
  cityRef.current = city;

  const [state, setState] = useState<WeatherState>(() => ({
    cityKey: currentCityKey,
    bundle: null,
    loading: true,
    refreshing: false,
    fetchError: null,
  }));
  const stateRef = useRef(state);
  stateRef.current = state;

  /** Monotonic request id: a response is applied only if it is still the latest request. */
  const seqRef = useRef(0);

  const request = useCallback((forceRefresh: boolean) => {
    const targetCity = cityRef.current;
    const targetKey = cityKeyOf(targetCity);
    const seq = ++seqRef.current;

    const previous = stateRef.current;
    const hasCurrentData = previous.cityKey === targetKey && previous.bundle !== null;

    if (hasCurrentData) {
      setState({ ...previous, refreshing: true, fetchError: null });
    } else {
      setState({
        cityKey: targetKey,
        bundle: null,
        loading: true,
        refreshing: false,
        fetchError: null,
      });
    }

    // Start the request immediately; a synchronous throw is converted into a handled
    // rejection and both handlers are attached right away (no unhandled rejection).
    let pending: Promise<WeatherBundle>;
    try {
      pending = fetchWeatherBundle(targetCity, {
        forceRefresh: hasCurrentData && forceRefresh,
      });
    } catch (error) {
      pending = Promise.reject(error);
    }

    pending.then(
      (nextBundle: WeatherBundle) => {
        if (seqRef.current !== seq) return;
        setState((prev) => ({
          ...prev,
          bundle: nextBundle,
          loading: false,
          refreshing: false,
          fetchError: null,
        }));
      },
      (error: unknown) => {
        if (seqRef.current !== seq) return;
        setState((prev) => ({
          ...prev,
          loading: false,
          refreshing: false,
          fetchError: toErrorMessage(error),
        }));
      },
    );
  }, []);

  // Auto-load for the current city (explicitly respects the 10-minute cache).
  // The cleanup invalidates in-flight requests so a city switch (or unmount) can
  // never apply the previous city's response.
  useEffect(() => {
    request(false);
    return () => {
      seqRef.current += 1;
    };
  }, [currentCityKey, request]);

  const refresh = useCallback(() => request(true), [request]);
  const retry = useCallback(() => request(true), [request]);

  // State that belongs to a previous city must never flash on screen after a switch.
  const matchesCurrentCity = state.cityKey === currentCityKey;
  const bundle = matchesCurrentCity ? state.bundle : null;
  const loading = matchesCurrentCity ? state.loading : true;
  const refreshing = matchesCurrentCity ? state.refreshing : false;
  const fetchError = matchesCurrentCity ? state.fetchError : null;

  const computed = useMemo<{ overview: RunOverview | null; overviewError: string | null }>(() => {
    if (!bundle) return { overview: null, overviewError: null };
    try {
      return { overview: evaluateRunOverview(bundle), overviewError: null };
    } catch {
      return { overview: null, overviewError: OVERVIEW_ERROR_MESSAGE };
    }
  }, [bundle]);

  const error = fetchError ?? computed.overviewError;

  return {
    bundle,
    overview: computed.overview,
    loading,
    refreshing,
    error,
    isStale: bundle?.fromStaleCache === true,
    airQualityAvailable: bundle?.airQualityAvailable !== false,
    lastUpdatedAt: bundle?.fetchedAt ?? null,
    refresh,
    retry,
  };
}
