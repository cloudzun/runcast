import type { WmoWeatherInfo } from '@/types';

/**
 * WMO 天气码 → 中文描述 / 图标类型映射（SPEC §3.2、§7.2 / TASK_BOARD T-001）。
 *
 * 包含 Open-Meteo Weather interpretation codes 的全部 28 个已知代码：
 * 0–3、45、48、51–57、61–67、71–77、80–82、85、86、95、96、99。
 *
 * 语义约定（供 T-003 / T-004 / T-005 复用）：
 * - `isPrecipitation`：毛毛雨、冻雨、雨、雪、雪粒、阵雨、阵雪、雷暴均为 true；
 *   晴、多云、阴天、雾、雾凇为 false。
 * - `isSevere`：冻雨/冻毛毛雨（56/57/66/67）、大雨（65）、大雪（75）、
 *   强阵雨（82）、强阵雪（86）、雷暴及伴冰雹（95/96/99）为 true；其余为 false。
 *   注意：评分与安全熔断请以 SPEC §5.2 的原始天气码分组为准，不要用此标记替代。
 */
export const WMO_WEATHER_CODES: Readonly<Record<number, WmoWeatherInfo>> = {
  0: { code: 0, label: '晴朗', icon: 'sun', isPrecipitation: false, isSevere: false },
  1: { code: 1, label: '大致晴朗', icon: 'partly-cloudy', isPrecipitation: false, isSevere: false },
  2: { code: 2, label: '局部多云', icon: 'partly-cloudy', isPrecipitation: false, isSevere: false },
  3: { code: 3, label: '阴天', icon: 'cloudy', isPrecipitation: false, isSevere: false },
  45: { code: 45, label: '雾', icon: 'fog', isPrecipitation: false, isSevere: false },
  48: { code: 48, label: '雾凇', icon: 'fog', isPrecipitation: false, isSevere: false },
  51: { code: 51, label: '小毛毛雨', icon: 'drizzle', isPrecipitation: true, isSevere: false },
  53: { code: 53, label: '中等毛毛雨', icon: 'drizzle', isPrecipitation: true, isSevere: false },
  55: { code: 55, label: '浓密毛毛雨', icon: 'drizzle', isPrecipitation: true, isSevere: false },
  56: { code: 56, label: '轻度冻毛毛雨', icon: 'freezing-rain', isPrecipitation: true, isSevere: true },
  57: { code: 57, label: '强冻毛毛雨', icon: 'freezing-rain', isPrecipitation: true, isSevere: true },
  61: { code: 61, label: '小雨', icon: 'rain', isPrecipitation: true, isSevere: false },
  63: { code: 63, label: '中雨', icon: 'rain', isPrecipitation: true, isSevere: false },
  65: { code: 65, label: '大雨', icon: 'heavy-rain', isPrecipitation: true, isSevere: true },
  66: { code: 66, label: '轻度冻雨', icon: 'freezing-rain', isPrecipitation: true, isSevere: true },
  67: { code: 67, label: '强冻雨', icon: 'freezing-rain', isPrecipitation: true, isSevere: true },
  71: { code: 71, label: '小雪', icon: 'snow', isPrecipitation: true, isSevere: false },
  73: { code: 73, label: '中雪', icon: 'snow', isPrecipitation: true, isSevere: false },
  75: { code: 75, label: '大雪', icon: 'snow', isPrecipitation: true, isSevere: true },
  77: { code: 77, label: '雪粒', icon: 'snow', isPrecipitation: true, isSevere: false },
  80: { code: 80, label: '小阵雨', icon: 'rain', isPrecipitation: true, isSevere: false },
  81: { code: 81, label: '中等阵雨', icon: 'rain', isPrecipitation: true, isSevere: false },
  82: { code: 82, label: '强阵雨', icon: 'heavy-rain', isPrecipitation: true, isSevere: true },
  85: { code: 85, label: '小阵雪', icon: 'snow', isPrecipitation: true, isSevere: false },
  86: { code: 86, label: '强阵雪', icon: 'snow', isPrecipitation: true, isSevere: true },
  95: { code: 95, label: '雷暴', icon: 'thunderstorm', isPrecipitation: true, isSevere: true },
  96: { code: 96, label: '雷暴伴小冰雹', icon: 'thunderstorm', isPrecipitation: true, isSevere: true },
  99: { code: 99, label: '雷暴伴大冰雹', icon: 'thunderstorm', isPrecipitation: true, isSevere: true },
};

/** 未知 WMO 天气码的兜底描述（不带具体 code）。 */
export const UNKNOWN_WEATHER_INFO: WmoWeatherInfo = {
  code: -1,
  label: '未知天气',
  icon: 'cloudy',
  isPrecipitation: false,
  isSevere: false,
};

/**
 * 查询 WMO 天气码对应的中文描述与图标类型。
 * 未收录的天气码不会抛错，返回 `code` 保留原值、`label` 为「未知天气」的兜底对象。
 */
export function getWeatherInfo(code: number): WmoWeatherInfo {
  return WMO_WEATHER_CODES[code] ?? { ...UNKNOWN_WEATHER_INFO, code };
}
