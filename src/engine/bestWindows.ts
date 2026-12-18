import type {
  BestRunWindow,
  DailyWeather,
  DaylightPhase,
  HourlyRunAssessment,
  RunGrade,
} from '@/types';
import { scoreToGrade } from './runningScore';

/**
 * 未来 24 小时最佳开跑窗口与光线阶段（SPEC §5.3 / ADR-006）。
 *
 * 纯函数：所有时间均按入参的城市本地挂钟 ISO 字符串（YYYY-MM-DDTHH:mm）处理，
 * 不读取系统时钟，结果不受浏览器时区影响。
 */

/** 光线阶段 → 中文标签（SPEC §5.3 / ADR-011）。 */
export const DAYLIGHT_LABELS: Record<DaylightPhase, string> = {
  morning: '晨跑 · 日出光线',
  daytime: '白天',
  evening: '傍晚 · 日落前后',
  night: '夜跑 · 建议反光装备',
};

/** 返回光线阶段对应的中文标签。 */
export function getDaylightLabel(phase: DaylightPhase): string {
  return DAYLIGHT_LABELS[phase];
}

/** 把 "HH:mm" 解析为当日分钟数；非法输入返回 null。 */
function hhmmToMinutes(value: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

/**
 * 根据 `isoLocalTime` 的日期与时分、匹配 `daily` 中同日期条目的 sunrise/sunset 判定光线阶段。
 *
 * 规则（边界值归后一段，ADR-014 兼容高纬度日出晚于 09:30）：
 * - morningStart = sunrise - 30min，dayStart = Math.max(09:30, sunrise)
 * - eveningStart = sunset - 60min，eveningEnd = sunset + 45min
 * - < morningStart 或 >= eveningEnd → night
 * - [eveningStart, eveningEnd) → evening
 * - [morningStart, dayStart) → morning
 * - [dayStart, eveningStart) → daytime
 * - 找不到同日期条目（或 sunrise/sunset 无法解析）→ night
 */
export function getDaylightPhase(isoLocalTime: string, daily: DailyWeather[]): DaylightPhase {
  const date = isoLocalTime.slice(0, 10);
  const day = daily.find((entry) => entry.date === date);
  if (!day) return 'night';

  // 直接取字符串的 HH:mm 段（不经过 Date），避免时区偏移。
  const sunrise = hhmmToMinutes(day.sunrise.length >= 16 ? day.sunrise.slice(11, 16) : '--:--');
  const sunset = hhmmToMinutes(day.sunset.length >= 16 ? day.sunset.slice(11, 16) : '--:--');
  const minutes = hhmmToMinutes(isoLocalTime.length >= 16 ? isoLocalTime.slice(11, 16) : '--:--');
  if (sunrise === null || sunset === null || minutes === null) return 'night';

  const morningStart = sunrise - 30;
  const dayStart = Math.max(9 * 60 + 30, sunrise);
  const eveningStart = sunset - 60;
  const eveningEnd = sunset + 45;

  if (minutes < morningStart || minutes >= eveningEnd) return 'night';
  if (minutes >= eveningStart) return 'evening';
  if (minutes < dayStart) return 'morning';
  return 'daytime';
}

const ISO_LOCAL_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/;

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

/**
 * 对 "YYYY-MM-DDTHH:mm" 城市本地挂钟字符串加 1 小时（SPEC §5.3）。
 *
 * 手写年 / 月 / 日 / 时进位（含闰年），完全不依赖 `Date` 与浏览器时区：
 * 例如 "2026-12-18T23:00" → "2026-12-19T00:00"、"2026-12-31T23:00" → "2027-01-01T00:00"。
 * 非法输入原样返回。
 */
export function addOneHourIso(isoLocalTime: string): string {
  const match = ISO_LOCAL_RE.exec(isoLocalTime);
  if (!match) return isoLocalTime;

  let year = Number(match[1]);
  let month = Number(match[2]);
  let day = Number(match[3]);
  let hours = Number(match[4]);
  const minutes = Number(match[5]);

  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > daysInMonth(year, month) ||
    hours > 23 ||
    minutes > 59
  ) {
    return isoLocalTime;
  }

  hours += 1;
  if (hours >= 24) {
    hours = 0;
    day += 1;
    if (day > daysInMonth(year, month)) {
      day = 1;
      month += 1;
      if (month > 12) {
        month = 1;
        year += 1;
      }
    }
  }

  return `${String(year).padStart(4, '0')}-${pad2(month)}-${pad2(day)}T${pad2(hours)}:${pad2(
    minutes,
  )}`;
}

interface WindowCandidate {
  startIndex: number;
  window: BestRunWindow;
}

const REASON_BY_GRADE: Record<RunGrade, string> = {
  excellent: '跑指优秀，温湿度与风况配合理想，适合安排户外训练。',
  good: '跑指适宜，整体条件良好，适合按计划开跑。',
  fair: '跑指一般，存在一定不利因素，建议控制强度并关注体感。',
  poor: '跑指较差，条件不理想，建议缩短距离或改为室内训练。',
  danger: '跑指不佳，户外跑步风险较高，建议改为室内训练或休息。',
};

function buildReason(grade: RunGrade, hasSafetyAlert: boolean): string {
  if (hasSafetyAlert) {
    return '窗口内存在安全警示时段，不建议户外跑步，建议改室内训练或休息。';
  }
  return REASON_BY_GRADE[grade];
}

function buildCandidate(
  assessments: HourlyRunAssessment[],
  indices: number[],
  daily: DailyWeather[],
): WindowCandidate {
  const hours = indices.map((index) => assessments[index].hour);
  const scores = indices.map((index) => assessments[index].scoreResult.score);
  const count = indices.length;

  // SPEC §5.3：2 小时窗口取 Math.round 平均；1 小时退化窗口直接取该小时分数。
  let score = count === 1 ? scores[0] : Math.round((scores[0] + scores[1]) / 2);

  // 窗口内任一小时有 safetyAlert → 窗口最终分封顶 25。
  const hasSafetyAlert = indices.some(
    (index) => assessments[index].scoreResult.safetyAlert !== null,
  );
  if (hasSafetyAlert) {
    score = Math.min(score, 25);
  }

  const startTime = hours[0].time;
  const endTime = addOneHourIso(hours[count - 1].time);
  const daylightPhase = getDaylightPhase(startTime, daily);
  const { grade, gradeLabel } = scoreToGrade(score);

  const sum = (pick: (hour: (typeof hours)[number]) => number): number =>
    hours.reduce((total, hour) => total + pick(hour), 0) / count;

  const maxPrecipProb = Math.max(...hours.map((hour) => hour.precipitationProbability));
  const aqiValues = hours
    .map((hour) => hour.airQuality?.usAqi ?? null)
    .filter((value): value is number => value !== null);
  const maxUsAqi = aqiValues.length > 0 ? Math.max(...aqiValues) : null;

  return {
    startIndex: indices[0],
    window: {
      startTime,
      endTime,
      score,
      grade,
      gradeLabel,
      daylightPhase,
      daylightLabel: DAYLIGHT_LABELS[daylightPhase],
      avgTempC: sum((hour) => hour.temperatureC),
      avgApparentTempC: sum((hour) => hour.apparentTemperatureC),
      maxPrecipProb,
      avgWindSpeedKmh: sum((hour) => hour.windSpeedKmh),
      maxUsAqi,
      reason: buildReason(grade, hasSafetyAlert),
    },
  };
}

/**
 * 排序：最终分降序 → maxPrecipProb 升序 → startTime 升序（更早优先）。
 */
function compareCandidates(a: WindowCandidate, b: WindowCandidate): number {
  if (b.window.score !== a.window.score) return b.window.score - a.window.score;
  if (a.window.maxPrecipProb !== b.window.maxPrecipProb) {
    return a.window.maxPrecipProb - b.window.maxPrecipProb;
  }
  if (a.window.startTime < b.window.startTime) return -1;
  if (a.window.startTime > b.window.startTime) return 1;
  return a.startIndex - b.startIndex;
}

/**
 * 未来 24 小时最佳开跑窗口（SPEC §5.3 修订版 / ADR-006）。
 *
 * - n === 0 → []；n === 1 → 1 小时退化窗口；n >= 2 → 起始索引 i = 0..n-2 的 2 小时窗口。
 * - 按排序贪心挑选最多 3 个互不重叠窗口（起始索引差 < 2 视为重叠并跳过）。
 */
export function findBestRunWindows(
  next24Hours: HourlyRunAssessment[],
  daily: DailyWeather[],
): BestRunWindow[] {
  const n = next24Hours.length;
  if (n === 0) return [];

  const candidates: WindowCandidate[] = [];

  if (n === 1) {
    candidates.push(buildCandidate(next24Hours, [0], daily));
  } else {
    for (let i = 0; i < n - 1; i += 1) {
      // ADR-014 / P2-3：仅连续小时配对为 2 小时窗口，跳过因缺失小时导致的跨空洞组合。
      if (next24Hours[i + 1].hour.time !== addOneHourIso(next24Hours[i].hour.time)) {
        continue;
      }
      candidates.push(buildCandidate(next24Hours, [i, i + 1], daily));
    }
  }

  candidates.sort(compareCandidates);

  const selected: WindowCandidate[] = [];
  for (const candidate of candidates) {
    if (selected.length >= 3) break;
    const overlaps = selected.some(
      (chosen) => Math.abs(chosen.startIndex - candidate.startIndex) < 2,
    );
    if (overlaps) continue;
    selected.push(candidate);
  }

  return selected.map((candidate) => candidate.window);
}
