import type {
  AirQualityPoint,
  City,
  CurrentWeather,
  DailyWeather,
  HourlyWeather,
  WeatherBundle,
} from '@/types';
import { DEFAULT_CITY, PRESET_CITIES } from '@/constants';

/**
 * Deterministic fixtures for the T-006 integration suite.
 *
 * No network, no real clock: every date/time/timestamp is fixed. The App is
 * rendered with `@/services` mocked, so these values are what the hooks receive.
 */

export const BASE_DATE = '2026-12-18';
export const BASE_FETCHED_AT = 1765980000000;

export const BEIJING_CITY: City = DEFAULT_CITY;
export const SHANGHAI_CITY: City = PRESET_CITIES[1];

export const QINGDAO_CITY: City = {
  id: 'geo:1816670',
  name: '青岛',
  admin1: '山东省',
  country: '中国',
  countryCode: 'CN',
  latitude: 36.0667,
  longitude: 120.3833,
  timezone: 'Asia/Shanghai',
};

export const TOKYO_CITY: City = {
  id: 'geo:1850147',
  name: '东京',
  admin1: '东京都',
  country: '日本',
  countryCode: 'JP',
  latitude: 35.6895,
  longitude: 139.6917,
  timezone: 'Asia/Tokyo',
};

export const LOCATED_CITY: City = {
  id: 'coord:39.90_116.41',
  name: '当前位置',
  country: '当前定位',
  latitude: 39.9,
  longitude: 116.41,
};

export const IDEAL_AIR_QUALITY: AirQualityPoint = {
  usAqi: 42,
  europeanAqi: 30,
  pm25: 18.2,
  pm10: 30.5,
  ozone: 80,
};

export const EMPTY_AIR_QUALITY: AirQualityPoint = {
  usAqi: null,
  europeanAqi: null,
  pm25: null,
  pm10: null,
  ozone: null,
};

export function makeAirQuality(overrides: Partial<AirQualityPoint> = {}): AirQualityPoint {
  return { ...IDEAL_AIR_QUALITY, ...overrides };
}

export function makeHourly(overrides: Partial<HourlyWeather> = {}): HourlyWeather {
  return {
    time: `${BASE_DATE}T00:00`,
    temperatureC: 14,
    apparentTemperatureC: 12,
    relativeHumidity: 55,
    dewPointC: 8,
    windSpeedKmh: 10,
    windGustsKmh: 12,
    windDirectionDeg: 90,
    precipitationMm: 0,
    precipitationProbability: 10,
    uvIndex: 3,
    weatherCode: 1,
    isDay: true,
    airQuality: makeAirQuality(),
    ...overrides,
  };
}

export function makeCurrent(overrides: Partial<CurrentWeather> = {}): CurrentWeather {
  return { ...makeHourly({ time: `${BASE_DATE}T00:15` }), ...overrides };
}

export function makeDaily(date: string, overrides: Partial<DailyWeather> = {}): DailyWeather {
  return {
    date,
    weatherCode: 1,
    tempMaxC: 18,
    tempMinC: 8,
    apparentTempMaxC: 16,
    apparentTempMinC: 8,
    sunrise: `${date}T07:20`,
    sunset: `${date}T17:00`,
    uvIndexMax: 3,
    precipitationSumMm: 0,
    precipitationProbabilityMax: 10,
    windSpeedMaxKmh: 10,
    ...overrides,
  };
}

/** 24 hourly points for 2026-12-18 (00:00 → 23:00). */
export function makeHourlySeries(
  overrides: Partial<HourlyWeather> = {},
  count = 24,
): HourlyWeather[] {
  return Array.from({ length: count }, (_, index) =>
    makeHourly({
      ...overrides,
      time: `${BASE_DATE}T${String(index).padStart(2, '0')}:00`,
    }),
  );
}

/** Seven daily points for 2026-12-18 → 2026-12-24. */
export function makeDailySeries(overrides: Partial<DailyWeather> = {}, count = 7): DailyWeather[] {
  return Array.from({ length: count }, (_, index) =>
    makeDaily(`2026-12-${String(18 + index).padStart(2, '0')}`, overrides),
  );
}

export function makeBundle(overrides: Partial<WeatherBundle> = {}): WeatherBundle {
  return {
    city: BEIJING_CITY,
    timezone: 'Asia/Shanghai',
    fetchedAt: BASE_FETCHED_AT,
    fromStaleCache: false,
    airQualityAvailable: true,
    current: makeCurrent(),
    hourly: makeHourlySeries(),
    daily: makeDailySeries(),
    ...overrides,
  };
}

function stripTime(weather: Partial<HourlyWeather>): Partial<HourlyWeather> {
  const copy: Partial<HourlyWeather> = { ...weather };
  delete copy.time;
  return copy;
}

/**
 * Build a coherent bundle where `weather` is applied to the current conditions
 * and to every hour (so current score, windows, and selected-hour detail agree).
 */
export function makeWeatherScenario(
  weather: Partial<HourlyWeather> = {},
  bundleOverrides: Partial<WeatherBundle> = {},
): WeatherBundle {
  const fields = stripTime(weather);
  return makeBundle({
    current: makeCurrent({ ...fields, time: `${BASE_DATE}T00:15` }),
    hourly: makeHourlySeries(fields),
    daily: makeDailySeries(),
    ...bundleOverrides,
  });
}

/** Fields that restore the "ideal run" hour after applying POOR_WEATHER. */
export const IDEAL_HOUR_WEATHER: Partial<HourlyWeather> = {
  temperatureC: 14,
  apparentTemperatureC: 12,
  relativeHumidity: 55,
  dewPointC: 8,
  windSpeedKmh: 10,
  windGustsKmh: 12,
  windDirectionDeg: 90,
  precipitationMm: 0,
  precipitationProbability: 10,
  uvIndex: 3,
  weatherCode: 1,
  isDay: true,
  airQuality: makeAirQuality(),
};

/** Every dimension is bad (score 0) but no hard safety cap is triggered. */
export const POOR_WEATHER: Partial<HourlyWeather> = {
  temperatureC: 30,
  apparentTemperatureC: 30,
  relativeHumidity: 55,
  dewPointC: 25,
  windSpeedKmh: 30,
  windGustsKmh: 40,
  windDirectionDeg: 90,
  precipitationMm: 2,
  precipitationProbability: 70,
  uvIndex: 8,
  weatherCode: 63,
  isDay: true,
  airQuality: makeAirQuality({ usAqi: 180, ozone: 60 }),
};

/** Good hours at 07, 08, 10, 11, 16, 17 → windows morning / daytime / evening. */
export function makePhaseWindowsBundle(): WeatherBundle {
  const goodIndices = new Set([7, 8, 10, 11, 16, 17]);
  const hourly = makeHourlySeries(POOR_WEATHER).map((hour, index) =>
    goodIndices.has(index) ? { ...hour, ...IDEAL_HOUR_WEATHER } : hour,
  );
  return makeBundle({
    current: makeCurrent({ ...POOR_WEATHER, time: `${BASE_DATE}T00:15` }),
    hourly,
    daily: makeDailySeries(),
  });
}

/**
 * 24 hours whose temperature / dew point / wind / UV / AQI all vary by index,
 * so selecting a different hour must visibly change the detail strip.
 */
export function makeVaryingHoursBundle(city: City = BEIJING_CITY): WeatherBundle {
  const hourly = makeHourlySeries().map((hour, index) => ({
    ...hour,
    temperatureC: 10 + index,
    apparentTemperatureC: 8 + index,
    dewPointC: 4 + index,
    windSpeedKmh: 5 + (index % 10),
    windGustsKmh: 7 + (index % 10),
    precipitationProbability: (index * 3) % 100,
    uvIndex: index % 10,
    isDay: index >= 6 && index <= 18,
    airQuality: makeAirQuality({ usAqi: 30 + index * 2, ozone: 80 }),
  }));
  return makeBundle({
    city,
    current: makeCurrent({ ...hourly[0], time: `${BASE_DATE}T00:15` }),
    hourly,
  });
}
