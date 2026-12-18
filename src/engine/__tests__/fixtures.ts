import type {
  AirQualityPoint,
  City,
  CurrentWeather,
  DailyWeather,
  HourlyWeather,
  WeatherBundle,
} from '@/types';

/**
 * T-003 engine 单测共用的确定性测试数据工厂。
 * 默认值对应 SPEC §5.9 G1 的理想跑况（apparent 12 / dew 8 / 晴 / 微风 / AQI 35 / UV 3 / 白天）。
 */

export function makeAirQuality(overrides: Partial<AirQualityPoint> = {}): AirQualityPoint {
  return {
    usAqi: 35,
    europeanAqi: 20,
    pm25: 8,
    pm10: 12,
    ozone: 60,
    ...overrides,
  };
}

export function makeHourly(overrides: Partial<HourlyWeather> = {}): HourlyWeather {
  return {
    time: '2026-12-18T14:00',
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
  return { ...makeHourly({ time: '2026-12-18T14:15' }), ...overrides };
}

export function makeDaily(overrides: Partial<DailyWeather> = {}): DailyWeather {
  return {
    date: '2026-12-18',
    weatherCode: 1,
    tempMaxC: 18,
    tempMinC: 8,
    apparentTempMaxC: 16,
    apparentTempMinC: 8,
    sunrise: '2026-12-18T07:20',
    sunset: '2026-12-18T17:00',
    uvIndexMax: 3,
    precipitationSumMm: 0,
    precipitationProbabilityMax: 10,
    windSpeedMaxKmh: 10,
    ...overrides,
  };
}

export const TEST_CITY: City = {
  id: 'preset:beijing',
  name: '北京',
  admin1: '北京市',
  country: '中国',
  countryCode: 'CN',
  latitude: 39.9042,
  longitude: 116.4074,
  timezone: 'Asia/Shanghai',
};

export function makeBundle(overrides: Partial<WeatherBundle> = {}): WeatherBundle {
  return {
    city: TEST_CITY,
    timezone: 'Asia/Shanghai',
    fetchedAt: 0,
    fromStaleCache: false,
    airQualityAvailable: true,
    current: makeCurrent(),
    hourly: [makeHourly()],
    daily: [makeDaily()],
    ...overrides,
  };
}
