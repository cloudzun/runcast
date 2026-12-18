import { useId, useState } from 'react';
import { ArrowRight, Check, Gauge, GlassWater, Lightbulb, Shirt, SunMedium, TriangleAlert } from 'lucide-react';
import type { GearRecommendation, HeatStressLevel, HydrationAdvice, PaceImpactResult } from '@/types';
import { adjustPaceRange, formatPace } from '@/utils/format';
import { formatNumber } from './ui/helpers';

export interface AdvicePanelProps {
  gear: GearRecommendation;
  hydration: HydrationAdvice;
  paceImpact: PaceImpactResult;
}

/** 参考配速档位（秒/公里）：4:30 / 5:00 / 5:30 / 6:00 / 6:30。 */
const PACE_TIERS = [
  { label: '4:30', seconds: 270 },
  { label: '5:00', seconds: 300 },
  { label: '5:30', seconds: 330 },
  { label: '6:00', seconds: 360 },
  { label: '6:30', seconds: 390 },
] as const;

const DEFAULT_PACE_SECONDS = 330;

const HEAT_LEVEL_FALLBACK_LABELS: Record<HeatStressLevel, string> = {
  none: '舒适',
  mild: '轻度热负荷',
  moderate: '中度热负荷',
  high: '高度热负荷',
  extreme: '极高热风险',
};

const HEAT_LEVEL_BADGE_CLASS: Record<HeatStressLevel, string> = {
  none: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  mild: 'border-teal-200 bg-teal-50 text-teal-700',
  moderate: 'border-amber-200 bg-amber-50 text-amber-800',
  high: 'border-orange-200 bg-orange-50 text-orange-800',
  extreme: 'border-rose-200 bg-rose-50 text-rose-700',
};

/** 对引擎传入的掉速区间做兜底，保证交给 adjustPaceRange 的区间满足 0 <= lo <= hi。 */
function normalizeSlowdown(range: PaceImpactResult['slowdownPctRange']): [number, number] {
  const raw: [number, number] = Array.isArray(range) ? range : [0, 0];
  const lo = Number.isFinite(raw[0]) ? Math.max(0, raw[0]) : 0;
  const hi = Number.isFinite(raw[1]) ? Math.max(lo, raw[1]) : lo;
  return [lo, hi];
}

interface GearColumnProps {
  title: string;
  items: string[];
  emptyText: string;
}

function GearColumn({ title, items, emptyText }: GearColumnProps) {
  const list = Array.isArray(items) ? items.filter((item) => typeof item === 'string' && item.trim().length > 0) : [];

  return (
    <div className="min-w-0 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
      <h4 className="text-xs font-semibold tracking-wide text-slate-500">{title}</h4>
      {list.length > 0 ? (
        <ul className="mt-1.5 space-y-1">
          {list.map((item, index) => (
            <li key={`${title}-${index}`} className="flex items-start gap-1.5 text-sm leading-snug text-slate-700">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-500" aria-hidden="true" />
              <span className="min-w-0 break-words">{item}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1.5 text-sm text-slate-500">{emptyText}</p>
      )}
    </div>
  );
}

/**
 * 单一复合卡片：穿衣与装备 / 补水与防晒 / 高温配速折损（含参考配速档位本地 state 与实时换算）。
 * 不调用 engine；仅使用 `@/utils/format` 的 adjustPaceRange / formatPace。
 */
export function AdvicePanel({ gear, hydration, paceImpact }: AdvicePanelProps) {
  const [selectedPace, setSelectedPace] = useState<number>(DEFAULT_PACE_SECONDS);
  const panelId = useId();
  const paceGroupLabelId = useId();

  const slowdown = normalizeSlowdown(paceImpact.slowdownPctRange);
  const adjusted = adjustPaceRange(selectedPace, slowdown);
  const selectedTier = PACE_TIERS.find((tier) => tier.seconds === selectedPace);
  const selectedPaceLabel = selectedTier ? selectedTier.label : formatPace(selectedPace);

  const level = paceImpact.level;
  const levelLabel =
    paceImpact.levelLabel?.trim() || HEAT_LEVEL_FALLBACK_LABELS[level] || '热负荷等级暂缺';
  const levelBadgeClass = HEAT_LEVEL_BADGE_CLASS[level] ?? HEAT_LEVEL_BADGE_CLASS.none;
  const slowdownActive = slowdown[0] > 0 || slowdown[1] > 0;
  const slowdownRangeText = `${formatNumber(slowdown[0], 1)}%–${formatNumber(slowdown[1], 1)}%`;

  const gearHeadline = gear.headline?.trim() || '按跑步等效体感给出的分层穿衣建议';
  const gearTip =
    gear.tip?.trim() || '开跑 10 分钟后身体会升温，出门时微凉属正常，请按体感及时增减衣物。';
  const waterText = hydration.waterPerHourMl?.trim() || '--';
  const needElectrolytes = hydration.needElectrolytes === true;
  const electrolyteNote =
    hydration.electrolyteNote?.trim() ||
    (needElectrolytes ? '建议及时补充电解质水或盐丸。' : '短时间慢跑通常无需额外补充电解质。');
  const uvLevelText = hydration.uvLevelLabel?.trim() || '暂缺';
  const sunProtectionNote = hydration.sunProtectionNote?.trim() || '暂无防晒建议';
  const paceAdvice = paceImpact.advice?.trim() || '暂无配速建议';

  return (
    <section
      aria-label="跑者穿衣、补水与配速建议"
      className="flex h-full flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-5"
    >
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
          <Shirt className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">跑者决策建议</h2>
          <p className="text-xs text-slate-500">穿衣装备 · 补水防晒 · 高温配速折损</p>
        </div>
      </div>

      <div className="mt-4 flex flex-1 flex-col justify-between divide-y divide-slate-100">
        {/* 第一段：穿衣与装备 */}
        <section aria-labelledby={`${panelId}-gear`} className="pb-4">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <h3 id={`${panelId}-gear`} className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <Shirt className="h-4 w-4 text-sky-600" aria-hidden="true" />
              穿衣与装备
            </h3>
            <p className="text-xs text-slate-500">按开跑 10 分钟后的体感推荐</p>
          </div>
          <p className="mt-1.5 break-words text-sm leading-relaxed text-slate-600">{gearHeadline}</p>
          <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <GearColumn title="上装" items={gear.tops} emptyText="暂无上装建议" />
            <GearColumn title="下装" items={gear.bottoms} emptyText="暂无下装建议" />
            <GearColumn title="配件" items={gear.accessories} emptyText="当前天气无需额外配件" />
          </div>
          <p className="mt-2.5 flex items-start gap-2 rounded-xl border border-amber-200/80 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-800">
            <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
            <span className="min-w-0 break-words">
              <span className="font-semibold">开跑提醒：</span>
              {gearTip}
            </span>
          </p>
        </section>

        {/* 第二段：补水与防晒 */}
        <section aria-labelledby={`${panelId}-hydration`} className="py-4">
          <h3 id={`${panelId}-hydration`} className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <GlassWater className="h-4 w-4 text-sky-600" aria-hidden="true" />
            补水与防晒
          </h3>
          <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="min-w-0 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-slate-500">建议补水量</p>
                  <p className="mt-1 break-words text-xl font-bold leading-tight text-slate-900 tabular-nums">
                    {waterText}
                  </p>
                </div>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-sky-600">
                  <GlassWater className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <p
                className={`mt-2.5 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                  needElectrolytes
                    ? 'border-amber-200 bg-amber-50 text-amber-800'
                    : 'border-slate-200 bg-white text-slate-600'
                }`}
              >
                {needElectrolytes ? (
                  <TriangleAlert className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {needElectrolytes ? '需补充电解质' : '电解质按需补充'}
              </p>
              <p className="mt-2 break-words text-sm leading-relaxed text-slate-600">{electrolyteNote}</p>
            </div>

            <div className="min-w-0 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-slate-500">UV / SPF 防晒</p>
                  <p className="mt-1 break-words text-xl font-bold leading-tight text-slate-900">{uvLevelText}</p>
                </div>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-600">
                  <SunMedium className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-2 break-words text-sm leading-relaxed text-slate-600">{sunProtectionNote}</p>
            </div>
          </div>
        </section>

        {/* 第三段：高温配速折损 + 参考配速换算 */}
        <section aria-labelledby={`${panelId}-pace`} className="pt-4">
          <h3 id={`${panelId}-pace`} className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <Gauge className="h-4 w-4 text-sky-600" aria-hidden="true" />
            高温配速折损
          </h3>
          <div className="mt-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500">热负荷指数（气温 + 露点）</p>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="text-2xl font-bold leading-none text-slate-900 tabular-nums">
                    {formatNumber(paceImpact.heatLoadIndex, 1)}
                  </span>
                  <span className="text-sm font-medium text-slate-500">°C</span>
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${levelBadgeClass}`}
                  >
                    {levelLabel}
                  </span>
                </div>
              </div>
              <div className="min-w-0 sm:text-right">
                <p className="text-xs font-medium text-slate-500">预计配速衰减</p>
                <p className="mt-1 text-base font-bold leading-tight text-slate-900 tabular-nums">
                  {slowdownActive ? `掉速 ${slowdownRangeText}` : '无显著掉速'}
                </p>
              </div>
            </div>
            <p className="mt-2 break-words text-sm leading-relaxed text-slate-600">{paceAdvice}</p>

            <div className="mt-3 grid grid-cols-1 items-center gap-3 border-t border-slate-200/80 pt-3 md:grid-cols-[auto_minmax(0,1fr)]">
              <div className="min-w-0">
                <p id={paceGroupLabelId} className="text-xs font-medium text-slate-500">
                  参考配速档位（分钟/公里）
                </p>
                <div role="group" aria-labelledby={paceGroupLabelId} className="mt-2 flex flex-wrap gap-1.5">
                  {PACE_TIERS.map((tier) => {
                    const isSelected = tier.seconds === selectedPace;
                    return (
                      <button
                        key={tier.seconds}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => setSelectedPace(tier.seconds)}
                        className={`relative inline-flex min-h-[44px] min-w-[2.75rem] items-center justify-center rounded-xl border px-2 text-sm font-semibold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2 ${
                          isSelected
                            ? 'border-sky-600 bg-sky-600 text-white shadow-sm'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-sky-300 hover:bg-sky-50'
                        }`}
                      >
                        {isSelected ? (
                          <Check className="absolute right-1 top-1 h-3 w-3" aria-hidden="true" />
                        ) : null}
                        {tier.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div aria-live="polite" className="min-w-0 rounded-xl border border-sky-200 bg-white p-3.5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  <div className="min-w-0">
                    <p className="text-xs text-slate-500">参考配速</p>
                    <p className="text-lg font-bold leading-tight text-slate-800 tabular-nums">{selectedPaceLabel}</p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-xs text-slate-500">建议配速区间</p>
                    <p className="text-2xl font-bold leading-tight tracking-tight text-sky-700 tabular-nums">
                      {adjusted.formattedRange}
                      <span className="ml-1.5 text-sm font-medium text-slate-500">min/km</span>
                    </p>
                  </div>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                  {slowdownActive
                    ? `按预计掉速 ${slowdownRangeText} 实时换算，建议用体感或心率辅助控速。`
                    : '当前热负荷无显著掉速，可按参考配速执行。'}
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>
    </section>
  );
}
