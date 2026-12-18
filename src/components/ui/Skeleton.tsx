export interface SkeletonProps {
  /** 通过 Tailwind 类控制骨架块的宽高与圆角，例如 `h-6 w-32`。 */
  className?: string;
}

/** 加载占位骨架块（DESIGN §4：结构匹配的骨架屏，`animate-pulse`）。 */
export function Skeleton({ className = '' }: SkeletonProps) {
  return <div aria-hidden="true" className={`animate-pulse rounded-lg bg-slate-200/80 ${className}`.trim()} />;
}
