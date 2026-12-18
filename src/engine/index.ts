import type { HourlyRunAssessment, HourlyWeather, RunOverview, WeatherBundle } from '@/types';
import { findBestRunWindows, getDaylightPhase } from './bestWindows';
import { recommendGear } from './gearAdvisor';
import { recommendHydration } from './hydration';
import { calculatePaceImpact } from './paceImpact';
import { calculateRunScore, evaluateDailyRunScore } from './runningScore';

export { calculateRunScore, evaluateDailyRunScore, scoreToGrade } from './runningScore';
export type { ScoreGrade } from './runningScore';
export {
  addOneHourIso,
  DAYLIGHT_LABELS,
  findBestRunWindows,
  getDaylightLabel,
  getDaylightPhase,
} from './bestWindows';
export { recommendGear } from './gearAdvisor';
export { recommendHydration } from './hydration';
export { adjustPaceRange, calculatePaceImpact, formatPace } from './paceImpact';

/**
 * 找到 `bundle.current.time` 所在小时在 `hourly` 中的起始索引。
 *
 * 与 SPEC §4.4 当前小时对齐口径一致：先把 current.time 截断到小时前缀
 * （`current.time.slice(0, 13) + ':00'`），在 hourly.time 中找对应小时；
 * 若找不到则取首个 >= 当前小时前缀的条目；仍找不到则回退到 0。
 */
function findCurrentHourIndex(hourly: HourlyWeather[], currentTime: string): number {
  if (hourly.length === 0) return 0;

  const currentHourPrefix =
    currentTime.length >= 13 ? `${currentTime.slice(0, 13)}:00` : currentTime;

  const exactIndex = hourly.findIndex(
    (hour) => `${hour.time.slice(0, 13)}:00` === currentHourPrefix,
  );
  if (exactIndex >= 0) return exactIndex;

  const nextIndex = hourly.findIndex((hour) => hour.time >= currentHourPrefix);
  return nextIndex >= 0 ? nextIndex : 0;
}

/**
 * 统一聚合入口（SPEC §5.8）：一次性产出当前评分、未来 24 小时逐时评估、
 * 最佳窗口、全差标记、穿衣 / 补水 / 配速建议与 7 日评级。
 *
 * 纯函数：只读取 `bundle`，不改动入参、不访问网络 / DOM / 存储 / 系统时钟。
 */
export function evaluateRunOverview(bundle: WeatherBundle): RunOverview {
  const { current, hourly, daily } = bundle;

  const startIndex = findCurrentHourIndex(hourly, current.time);
  const next24Hours: HourlyRunAssessment[] = hourly
    .slice(startIndex, startIndex + 24)
    .map((hour) => ({
      hour,
      scoreResult: calculateRunScore(hour),
      daylightPhase: getDaylightPhase(hour.time, daily),
    }));

  const bestWindows = findBestRunWindows(next24Hours, daily);
  const allWindowsPoor = bestWindows.length === 0 || bestWindows[0].score < 45;

  return {
    currentScore: calculateRunScore(current),
    bestWindows,
    allWindowsPoor,
    gear: recommendGear(current),
    hydration: recommendHydration(current),
    paceImpact: calculatePaceImpact(current.temperatureC, current.dewPointC),
    next24Hours,
    dailyAssessments: daily.map((day) => evaluateDailyRunScore(day)),
  };
}
