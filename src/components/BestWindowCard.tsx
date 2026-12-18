import { CloudOff, Sunrise, Sunset, TriangleAlert } from 'lucide-react';
import type { BestRunWindow } from '@/types';
import { extractHHmm } from '@/utils/format';
import { GradeBadge } from './ui/GradeBadge';
import { formatNumber } from './ui/helpers';

export interface BestWindowCardProps {
  windows: BestRunWindow[];
  allWindowsPoor: boolean;
  sunrise?: string;
  sunset?: string;
}

const MAX_WINDOWS = 3;

/**
 * 未来 24 小时最佳开跑窗口：日出 / 日落胶囊、最多 3 张窗口卡（第 1 名带「最推荐」）、
 * 全差提示、空列表友好空态。
 */
export function BestWindowCard({ windows, allWindowsPoor, sunrise, sunset }: BestWindowCardProps) {
  const list = Array.isArray(windows) ? windows.slice(0, MAX_WINDOWS) : [];
  const sunriseText = extractHHmm(sunrise ?? '');
  const sunsetText = extractHHmm(sunset ?? '');

  return (
    <section
      aria-label="未来 24 小时最佳开跑窗口"
      className="flex h-full flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-wide text-sky-600">最佳开跑时段</p>
          <h2 className="mt-1 text-lg font-bold tracking-tight text-slate-900 sm:text-xl">未来 24 小时最佳开跑窗口</h2>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs text-amber-800">
            <Sunrise className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
            <span>日出</span>
            <span className="font-semibold tabular-nums">{sunriseText}</span>
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs text-indigo-800">
            <Sunset className="h-3.5 w-3.5 text-indigo-500" aria-hidden="true" />
            <span>日落</span>
            <span className="font-semibold tabular-nums">{sunsetText}</span>
          </span>
        </div>
      </div>

      {allWindowsPoor ? (
        <div
          role="status"
          className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm leading-relaxed text-amber-800"
        >
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
          <p>未来 24 小时户外条件均不理想，建议安排休息或室内跑步机</p>
        </div>
      ) : null}

      {list.length === 0 ? (
        <div className="mt-4 flex flex-1 flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-8 text-center">
          <CloudOff className="h-6 w-6 text-slate-400" aria-hidden="true" />
          <p className="text-sm font-medium text-slate-600">暂无可用的开跑窗口</p>
          <p className="text-xs leading-relaxed text-slate-500">逐时天气数据不足时无法推荐时段，请稍后刷新重试。</p>
        </div>
      ) : (
        <ol className="mt-4 flex-1 space-y-3">
          {list.map((window, index) => {
            const isFirst = index === 0;
            return (
              <li
                key={`${window.startTime}-${window.endTime}-${index}`}
                className={`rounded-xl border p-3.5 sm:p-4 ${
                  isFirst ? 'border-sky-300 bg-sky-50/50 shadow-sm' : 'border-slate-200 bg-slate-50/60'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                    <span
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-xs font-bold text-slate-600 tabular-nums ring-1 ring-slate-200"
                      aria-hidden="true"
                    >
                      {index + 1}
                    </span>
                    <span className="sr-only">第 {index + 1} 名</span>
                    <span className="whitespace-nowrap text-base font-bold text-slate-900 tabular-nums">
                      {extractHHmm(window.startTime ?? '')}–{extractHHmm(window.endTime ?? '')}
                    </span>
                    {isFirst ? (
                      <span className="rounded-full bg-sky-600 px-2 py-0.5 text-xs font-semibold text-white">最推荐</span>
                    ) : null}
                  </div>
                  <GradeBadge grade={window.grade} label={window.gradeLabel} score={window.score} />
                </div>

                <p className="mt-1.5 text-xs font-medium text-sky-700">
                  {window.daylightLabel?.trim() || '光线信息暂缺'}
                </p>

                <dl className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
                  <div className="inline-flex items-center gap-1">
                    <dt className="text-slate-500">温度</dt>
                    <dd className="font-semibold text-slate-800 tabular-nums">{formatNumber(window.avgTempC, 0)}°C</dd>
                  </div>
                  <div className="inline-flex items-center gap-1">
                    <dt className="text-slate-500">体感</dt>
                    <dd className="font-semibold text-slate-800 tabular-nums">
                      {formatNumber(window.avgApparentTempC, 0)}°C
                    </dd>
                  </div>
                  <div className="inline-flex items-center gap-1">
                    <dt className="text-slate-500">降水概率</dt>
                    <dd className="font-semibold text-slate-800 tabular-nums">
                      {formatNumber(window.maxPrecipProb, 0)}%
                    </dd>
                  </div>
                  <div className="inline-flex items-center gap-1">
                    <dt className="text-slate-500">风速</dt>
                    <dd className="font-semibold text-slate-800 tabular-nums">
                      {formatNumber(window.avgWindSpeedKmh, 0)} km/h
                    </dd>
                  </div>
                  <div className="inline-flex items-center gap-1">
                    <dt className="text-slate-500">AQI</dt>
                    <dd className="font-semibold text-slate-800 tabular-nums">
                      {window.maxUsAqi == null ? '暂缺' : formatNumber(window.maxUsAqi, 0)}
                    </dd>
                  </div>
                </dl>

                {window.reason?.trim() ? (
                  <p className="mt-2.5 break-words text-xs leading-relaxed text-slate-600">{window.reason}</p>
                ) : null}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
