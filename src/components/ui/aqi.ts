/** 空气质量等级样式（PRD F5：优 / 良 / 轻度敏感 / 中度污染 / 重度污染 / 严重污染）。 */
export interface AqiStyle {
  label: string;
  text: string;
  bg: string;
  border: string;
  bar: string;
  dot: string;
}

interface AqiLevel extends AqiStyle {
  max: number;
}

/**
 * US AQI 等级映射。颜色沿用 DESIGN §2 的五级语义色板
 * （优→emerald、良→teal、轻度敏感→amber、中度→orange、重度/严重→rose）。
 */
const AQI_LEVELS: AqiLevel[] = [
  { max: 50, label: '优', text: 'text-emerald-600', bg: 'bg-emerald-50', border: 'border-emerald-200', bar: 'bg-emerald-500', dot: 'bg-emerald-500' },
  { max: 100, label: '良', text: 'text-teal-600', bg: 'bg-teal-50', border: 'border-teal-200', bar: 'bg-teal-500', dot: 'bg-teal-500' },
  { max: 150, label: '轻度敏感', text: 'text-amber-600', bg: 'bg-amber-50', border: 'border-amber-200', bar: 'bg-amber-500', dot: 'bg-amber-500' },
  { max: 200, label: '中度污染', text: 'text-orange-600', bg: 'bg-orange-50', border: 'border-orange-200', bar: 'bg-orange-500', dot: 'bg-orange-500' },
  { max: 300, label: '重度污染', text: 'text-rose-600', bg: 'bg-rose-50', border: 'border-rose-200', bar: 'bg-rose-500', dot: 'bg-rose-500' },
  { max: Number.POSITIVE_INFINITY, label: '严重污染', text: 'text-rose-600', bg: 'bg-rose-50', border: 'border-rose-200', bar: 'bg-rose-500', dot: 'bg-rose-500' },
];

export function getAqiStyle(aqi: number): AqiStyle {
  const value = Number.isFinite(aqi) ? Math.max(0, aqi) : 0;
  const level = AQI_LEVELS.find((item) => value <= item.max) ?? AQI_LEVELS[AQI_LEVELS.length - 1];
  return {
    label: level.label,
    text: level.text,
    bg: level.bg,
    border: level.border,
    bar: level.bar,
    dot: level.dot,
  };
}
