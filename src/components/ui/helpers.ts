/**
 * 组件内部的纯展示辅助函数（非公共契约，不从 barrel 导出）。
 * 只做数值格式化与范围兜底，不涉及任何业务计算。
 */

/** 评分夹紧到 0–100 并四舍五入；非有限值按 0 处理。 */
export function clampScore(score: number): number {
  if (!Number.isFinite(score)) return 0;
  return Math.max(0, Math.min(100, Math.round(score)));
}

/**
 * 安全数字格式化：非有限值返回占位符 `—`，避免 `-0` 与 `NaN` 直接出现在界面。
 * 默认四舍五入到整数；可按需指定最多保留的小数位（0–6）。
 */
export function formatNumber(value: number, maximumFractionDigits = 0): string {
  if (!Number.isFinite(value)) return '—';
  const digits = Math.max(0, Math.min(6, Math.trunc(maximumFractionDigits)));
  const rounded = Number(value.toFixed(digits));
  const normalized = Object.is(rounded, -0) || rounded === 0 ? 0 : rounded;
  return normalized.toLocaleString('zh-CN', { maximumFractionDigits: digits });
}
