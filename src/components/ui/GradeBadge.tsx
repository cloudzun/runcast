import { Check, Minus, ShieldAlert, Sparkles, TriangleAlert } from 'lucide-react';
import type { RunGrade } from '@/types';
import { getGradeStyle } from './gradeStyles';
import { clampScore } from './helpers';

export interface GradeBadgeProps {
  grade: RunGrade;
  /** 覆盖默认中文等级标签（例如引擎返回的 gradeLabel）。 */
  label?: string;
  /** 可选评分数字（0–100），提供后与中文等级标签一起展示。 */
  score?: number;
  size?: 'sm' | 'md';
  className?: string;
}

function GradeIcon({ grade, className }: { grade: RunGrade; className: string }) {
  switch (grade) {
    case 'excellent':
      return <Sparkles className={className} aria-hidden="true" />;
    case 'good':
      return <Check className={className} aria-hidden="true" />;
    case 'fair':
      return <Minus className={className} aria-hidden="true" />;
    case 'poor':
      return <TriangleAlert className={className} aria-hidden="true" />;
    case 'danger':
      return <ShieldAlert className={className} aria-hidden="true" />;
    default:
      return <Minus className={className} aria-hidden="true" />;
  }
}

/**
 * 跑步适宜度等级徽章：语义色板 + 图标 + 中文等级标签（不只靠颜色区分）。
 * 传入 `score` 时展示为「86 极佳」；未传 `label` 时使用 SPEC §5.1 默认标签。
 */
export function GradeBadge({ grade, label, score, size = 'sm', className = '' }: GradeBadgeProps) {
  const style = getGradeStyle(grade);
  const text = label && label.trim().length > 0 ? label : style.label;
  const numericScore = typeof score === 'number' && Number.isFinite(score) ? score : null;
  const sizeClass = size === 'md' ? 'gap-1 px-2.5 py-1 text-sm' : 'gap-1 px-2 py-0.5 text-xs';

  return (
    <span
      className={`inline-flex max-w-full shrink-0 items-center overflow-hidden whitespace-nowrap rounded-full border font-semibold ${style.bg} ${style.border} ${style.text} ${sizeClass} ${className}`.trim()}
    >
      <GradeIcon grade={grade} className={size === 'md' ? 'h-4 w-4 shrink-0' : 'h-3.5 w-3.5 shrink-0'} />
      {numericScore !== null ? <span className="shrink-0 tabular-nums">{clampScore(numericScore)}</span> : null}
      <span className="min-w-0 truncate">{text}</span>
    </span>
  );
}
