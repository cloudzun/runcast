import type { RunGrade } from '@/types';

export interface GradeStyle {
  /** 默认中文等级标签（SPEC §5.1 / DESIGN §2）。 */
  label: string;
  /** 主色：评分数字 / 评分环 / 强调文本。 */
  text: string;
  /** 浅底徽章色。 */
  bg: string;
  /** 边框色。 */
  border: string;
  /** 进度环 / 迷你色条填充色。 */
  bar: string;
  /** 语义圆点色。 */
  dot: string;
}

/**
 * RunGrade 五级语义色板（DESIGN §2）。
 * 所有组件必须复用这一份映射，禁止在组件内另造颜色。
 * Tailwind 需要完整的类名字面量，因此这里全部写成静态字符串。
 */
export const GRADE_STYLES: Record<RunGrade, GradeStyle> = {
  excellent: {
    label: '极佳',
    text: 'text-emerald-600',
    bg: 'bg-emerald-50',
    border: 'border-emerald-200',
    bar: 'bg-emerald-500',
    dot: 'bg-emerald-500',
  },
  good: {
    label: '适宜',
    text: 'text-teal-600',
    bg: 'bg-teal-50',
    border: 'border-teal-200',
    bar: 'bg-teal-500',
    dot: 'bg-teal-500',
  },
  fair: {
    label: '一般',
    text: 'text-amber-600',
    bg: 'bg-amber-50',
    border: 'border-amber-200',
    bar: 'bg-amber-500',
    dot: 'bg-amber-500',
  },
  poor: {
    label: '较差',
    text: 'text-orange-600',
    bg: 'bg-orange-50',
    border: 'border-orange-200',
    bar: 'bg-orange-500',
    dot: 'bg-orange-500',
  },
  danger: {
    label: '不建议',
    text: 'text-rose-600',
    bg: 'bg-rose-50',
    border: 'border-rose-200',
    bar: 'bg-rose-500',
    dot: 'bg-rose-500',
  },
};

/** 运行时兜底：遇到未知等级时回退到 `fair` 样式，避免崩溃。 */
export function getGradeStyle(grade: RunGrade): GradeStyle {
  return GRADE_STYLES[grade] ?? GRADE_STYLES.fair;
}
