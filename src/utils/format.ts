/**
 * RunCast 公共格式化工具（SPEC §5.6 / ADR-004 / ADR-008）。
 *
 * 纯函数、零业务依赖，供 T-002 / T-003 / T-004 / T-005 共用。
 * T-003 的 src/engine/paceImpact.ts 应 re-export `adjustPaceRange` 与 `formatPace`。
 */

/** 无效配速的统一占位符。 */
const PACE_PLACEHOLDER = '--:--';

/** 八方位中文风向名称，索引 = Math.round(deg / 45) % 8。 */
const WIND_DIRECTIONS = ['北风', '东北风', '东风', '东南风', '南风', '西南风', '西风', '西北风'] as const;

/** 无法提取时间时的统一占位符。 */
const TIME_PLACEHOLDER = '--:--';

/**
 * 配速格式化：秒/公里 → "m:ss"。
 * - 非有限数或 <= 0 返回 "--:--"；
 * - 否则先四舍五入到整秒，再输出分钟 + 两位秒数（330 → "5:30"）。
 */
export function formatPace(secondsPerKm: number): string {
  if (!Number.isFinite(secondsPerKm) || secondsPerKm <= 0) {
    return PACE_PLACEHOLDER;
  }
  const total = Math.round(secondsPerKm);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/**
 * 按热负荷折损百分比区间换算建议配速区间。
 * - 0 <= lo <= hi；
 * - minSec = Math.round(base * (1 + lo / 100))，maxSec = Math.round(base * (1 + hi / 100))；
 * - formattedRange = formatPace(minSec) + "–" + formatPace(maxSec)（en dash U+2013，两侧无空格）；
 * - base 非有限或 <= 0 时返回 { minSec: 0, maxSec: 0, formattedRange: '--:--' }。
 */
export function adjustPaceRange(
  basePaceSecondsPerKm: number,
  slowdownPctRange: [number, number],
): { minSec: number; maxSec: number; formattedRange: string } {
  if (!Number.isFinite(basePaceSecondsPerKm) || basePaceSecondsPerKm <= 0) {
    return { minSec: 0, maxSec: 0, formattedRange: PACE_PLACEHOLDER };
  }
  const [lo, hi] = slowdownPctRange;
  const minSec = Math.round(basePaceSecondsPerKm * (1 + lo / 100));
  const maxSec = Math.round(basePaceSecondsPerKm * (1 + hi / 100));
  return {
    minSec,
    maxSec,
    formattedRange: `${formatPace(minSec)}–${formatPace(maxSec)}`,
  };
}

/**
 * 风向角度 → 八方位中文风向。
 * d = ((deg % 360) + 360) % 360；索引 = Math.round(d / 45) % 8。
 */
export function formatWindDirection(deg: number): string {
  const d = ((deg % 360) + 360) % 360;
  return WIND_DIRECTIONS[Math.round(d / 45) % 8] ?? '北风';
}

/**
 * 从城市本地 ISO 字符串中提取 "HH:mm"（不经过 Date，避免时区偏移）。
 * 长度不足 16 时返回 "--:--"。
 */
export function extractHHmm(isoLocalTime: string): string {
  return isoLocalTime.length >= 16 ? isoLocalTime.slice(11, 16) : TIME_PLACEHOLDER;
}

/** 全应用统一 4 档紫外线等级标签（SPEC §5.5 / ADR-014）。 */
export type UvLevelLabel = '低' | '中等' | '高' | '极高';

/**
 * 紫外线指数 → 4 档中文等级（SPEC §5.5 / ADR-014）：
 * `< 3` 低、`3–5.9` 中等、`6–7.9` 高、`>= 8` 极高；非有限数回退 `'低'`。
 */
export function getUvLevelLabel(uvIndex: number): UvLevelLabel {
  if (!Number.isFinite(uvIndex) || uvIndex < 3) return '低';
  if (uvIndex < 6) return '中等';
  if (uvIndex < 8) return '高';
  return '极高';
}
