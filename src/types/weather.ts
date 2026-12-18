import type { City } from './city';

/**
 * 天气领域契约（SPEC §3.2）。T-001 创建，后续任务不得改名或删除字段。
 */

export type WeatherIconKind =
  | 'sun'
  | 'partly-cloudy'
  | 'cloudy'
  | 'fog'
  | 'drizzle'
  | 'rain'
  | 'heavy-rain'
  | 'freezing-rain'
  | 'snow'
  | 'thunderstorm';

export interface WmoWeatherInfo {
  code: number;
  label: string;
  icon: WeatherIconKind;
  isPrecipitation: boolean;
  isSevere: boolean;
}

export interface AirQualityPoint {
  /** 美国标准 AQI (0-500)，数据缺失时为 null */
  usAqi: number | null;
  /** 欧洲标准 AQI，数据缺失时为 null */
  europeanAqi: number | null;
  /** PM2.5 (µg/m³) */
  pm25: number | null;
  /** PM10 (µg/m³) */
  pm10: number | null;
  /** 臭氧 O3 (µg/m³) */
  ozone: number | null;
}

export interface CurrentWeather {
  /** 城市本地时间 ISO 字符串，如 "2026-12-18T14:00" */
  time: string;
  temperatureC: number;
  apparentTemperatureC: number;
  relativeHumidity: number;
  dewPointC: number;
  windSpeedKmh: number;
  windGustsKmh: number;
  /** 0-360 度 */
  windDirectionDeg: number;
  precipitationMm: number;
  precipitationProbability: number;
  uvIndex: number;
  weatherCode: number;
  isDay: boolean;
  airQuality: AirQualityPoint | null;
}

export interface HourlyWeather {
  /** 城市本地时间 ISO 字符串，如 "2026-12-18T15:00" */
  time: string;
  temperatureC: number;
  apparentTemperatureC: number;
  relativeHumidity: number;
  dewPointC: number;
  windSpeedKmh: number;
  windGustsKmh: number;
  windDirectionDeg: number;
  precipitationMm: number;
  precipitationProbability: number;
  uvIndex: number;
  weatherCode: number;
  isDay: boolean;
  airQuality: AirQualityPoint | null;
}

export interface DailyWeather {
  /** 城市本地日期，如 "2026-12-18" */
  date: string;
  weatherCode: number;
  tempMaxC: number;
  tempMinC: number;
  apparentTempMaxC: number;
  apparentTempMinC: number;
  /** 本地 ISO 字符串，如 "2026-12-18T07:32" */
  sunrise: string;
  /** 本地 ISO 字符串，如 "2026-12-18T16:52" */
  sunset: string;
  uvIndexMax: number;
  precipitationSumMm: number;
  precipitationProbabilityMax: number;
  windSpeedMaxKmh: number;
}

export interface WeatherBundle {
  city: City;
  timezone: string;
  /** 数据实际拉取时间（Unix 毫秒时间戳） */
  fetchedAt: number;
  /** 是否命中降级过期缓存 */
  fromStaleCache: boolean;
  /** AQI 接口是否降级失败（失败时为 false，不影响天气主数据） */
  airQualityAvailable: boolean;
  current: CurrentWeather;
  /** 至少包含从当前小时起的未来 24 小时（推荐保留 API 返回的完整逐时数组，筛选逻辑由 engine 处理） */
  hourly: HourlyWeather[];
  /** 未来 7 天（含今天） */
  daily: DailyWeather[];
}
