import { useEffect, useRef } from 'react';
import { Check, ChevronLeft, ChevronRight, Clock, Droplet } from 'lucide-react';
import type { HourlyRunAssessment } from '@/types';
import { getWeatherInfo } from '@/constants';
import { extractHHmm } from '@/utils/format';
import { GradeBadge } from './ui/GradeBadge';
import { WeatherIcon } from './ui/WeatherIcon';
import { getAqiStyle } from './ui/aqi';
import { clampScore, formatNumber } from './ui/helpers';

export interface HourlyTimelineProps {
  hours: HourlyRunAssessment[];
  selectedIndex: number;
  onSelectIndex: (idx: number) => void;
}

const SCROLL_STEP_PX = 320;

const SCROLL_BUTTON_CLASS =
  'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40';

/**
 * 未来 24 小时逐时趋势：横向可滚动、左右快速按钮、每小时基础信息、点击/键盘选中高亮。
 * 仅负责列表与选中态；选中小时详情条由 T-005 在 App 层渲染（ADR-008）。
 */
export function HourlyTimeline({ hours, selectedIndex, onSelectIndex }: HourlyTimelineProps) {
  const list = Array.isArray(hours) ? hours : [];
  const scrollerRef = useRef<HTMLUListElement | null>(null);
  const cardRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    const scroller = scrollerRef.current;
    const selectedCard = cardRefs.current[selectedIndex];
    if (!scroller || !selectedCard) return;
    // 只横向滚动列表本身，避免 scrollIntoView 在首屏把整个页面纵向带到时间轴位置。
    const scrollerRect = scroller.getBoundingClientRect();
    const cardRect = selectedCard.getBoundingClientRect();
    if (cardRect.left < scrollerRect.left) {
      scroller.scrollLeft -= scrollerRect.left - cardRect.left + 8;
    } else if (cardRect.right > scrollerRect.right) {
      scroller.scrollLeft += cardRect.right - scrollerRect.right + 8;
    }
  }, [selectedIndex, list.length]);

  const scrollByStep = (delta: number) => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    if (typeof scroller.scrollBy === 'function') {
      scroller.scrollBy({ left: delta, behavior: 'smooth' });
    } else {
      scroller.scrollLeft += delta;
    }
  };

  return (
    <section
      aria-label="未来 24 小时逐时跑步趋势"
      className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">未来 24 小时逐时趋势</h2>
          <p className="mt-0.5 text-xs text-slate-500">点击任意小时查看评分，高亮为当前选中时段</p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => scrollByStep(-SCROLL_STEP_PX)}
            disabled={list.length === 0}
            aria-label="向左滚动逐时列表"
            className={SCROLL_BUTTON_CLASS}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => scrollByStep(SCROLL_STEP_PX)}
            disabled={list.length === 0}
            aria-label="向右滚动逐时列表"
            className={SCROLL_BUTTON_CLASS}
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {list.length === 0 ? (
        <div className="mt-4 flex flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-8 text-center">
          <Clock className="h-6 w-6 text-slate-400" aria-hidden="true" />
          <p className="text-sm font-medium text-slate-600">暂无逐时预报数据</p>
          <p className="text-xs leading-relaxed text-slate-500">天气数据加载后，这里会展示未来 24 小时逐时跑步趋势。</p>
        </div>
      ) : (
        <ul
          ref={scrollerRef}
          tabIndex={0}
          aria-label="逐小时跑步评估列表"
          className="mt-4 flex snap-x snap-mandatory gap-2 overflow-x-auto pb-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2"
        >
          {list.map((assessment, index) => {
            const { hour, scoreResult } = assessment;
            const weatherInfo = getWeatherInfo(hour.weatherCode);
            const selected = index === selectedIndex;
            const timeLabel = index === 0 ? '现在' : extractHHmm(hour.time);
            const temperature = formatNumber(hour.temperatureC, 0);
            const precipitation = formatNumber(hour.precipitationProbability, 0);
            const precipHasChance =
              Number.isFinite(hour.precipitationProbability) && hour.precipitationProbability > 0;
            const windKmh = Number.isFinite(hour.windSpeedKmh)
              ? `${formatNumber(hour.windSpeedKmh, 0)} km/h`
              : '—';
            const aqiValue = hour.airQuality?.usAqi;
            const hasAqi = typeof aqiValue === 'number' && Number.isFinite(aqiValue);
            const aqiStyle = hasAqi ? getAqiStyle(aqiValue) : null;
            const score = clampScore(scoreResult.score);
            const scoreLabel = scoreResult.gradeLabel?.trim() || undefined;

            return (
              <li key={`${hour.time}-${index}`} className="shrink-0 snap-start">
                <button
                  type="button"
                  ref={(node) => {
                    cardRefs.current[index] = node;
                  }}
                  onClick={() => onSelectIndex(index)}
                  aria-pressed={selected}
                  title={`${extractHHmm(hour.time)} ${weatherInfo.label}`}
                  className={`relative flex h-full min-h-[11rem] w-[7.5rem] flex-col items-center gap-1.5 rounded-xl border px-2 py-3 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2 ${
                    selected
                      ? 'border-sky-500 bg-sky-50 ring-2 ring-sky-500/25'
                      : 'border-slate-200 bg-white hover:border-sky-300 hover:bg-sky-50/40'
                  }`}
                >
                  <span className="flex items-center gap-1 text-xs font-semibold text-slate-700 tabular-nums">
                    {timeLabel}
                    {selected ? <Check className="h-3.5 w-3.5 text-sky-600" aria-hidden="true" /> : null}
                    {selected ? <span className="sr-only">已选中</span> : null}
                  </span>
                  <WeatherIcon
                    kind={weatherInfo.icon}
                    isDay={hour.isDay}
                    className={`h-6 w-6 ${hour.isDay ? 'text-amber-500' : 'text-indigo-500'}`}
                  />
                  <span className="sr-only">{weatherInfo.label}</span>
                  <span className="text-base font-bold leading-tight text-slate-900 tabular-nums">{temperature}°</span>
                  <GradeBadge grade={scoreResult.grade} label={scoreLabel} score={score} size="sm" />
                  <span className="inline-flex items-center gap-1 text-xs text-slate-600 tabular-nums">
                    {precipHasChance ? (
                      <Droplet className="h-3.5 w-3.5 shrink-0 text-sky-500" aria-hidden="true" />
                    ) : null}
                    <span>降水 {precipitation}%</span>
                  </span>
                  <span className="inline-flex items-center text-xs text-slate-600 tabular-nums">
                    <span>风速 {windKmh}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-xs text-slate-600 tabular-nums">
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${aqiStyle ? aqiStyle.dot : 'bg-slate-300'}`}
                      aria-hidden="true"
                    />
                    <span>{hasAqi ? `AQI ${formatNumber(aqiValue, 0)}` : 'AQI —'}</span>
                    <span className="sr-only">
                      {aqiStyle ? `，空气质量等级：${aqiStyle.label}` : '，空气质量数据暂缺'}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
