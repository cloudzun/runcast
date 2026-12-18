import { CalendarDays, CloudOff, Droplet, SunMedium, Sunrise, Wind } from 'lucide-react';
import type { DailyRunAssessment } from '@/types';
import { getWeatherInfo } from '@/constants';
import { extractHHmm } from '@/utils/format';
import { GradeBadge } from './ui/GradeBadge';
import { WeatherIcon } from './ui/WeatherIcon';
import { formatNumber } from './ui/helpers';

export interface DailyForecastProps {
  days: DailyRunAssessment[];
}

const MAX_DAYS = 7;
const WEEKDAY_LABELS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'] as const;

/**
 * 桌面表格行与移动卡片共用列宽（md 及以上才启用表格行布局）。
 * md 段收窄部分列，为新增的「紫外线 / 日照」列留出空间；
 * lg 段（≥1024px）再恢复舒展列宽，保证 1024px 下不横向溢出。
 */
const DESKTOP_ROW_GRID =
  'md:grid md:grid-cols-[4rem_minmax(0,1fr)_6rem_4.75rem_5.25rem_6rem_minmax(5rem,5.5rem)] lg:grid-cols-[5.5rem_minmax(0,1fr)_6.5rem_5rem_5.5rem_6.5rem_minmax(6.5rem,9rem)] md:items-center md:gap-3';

type DailyUvLevel = '低' | '中等' | '高' | '极高';

/** 每日最大 UV 的文字等级（SPEC §5.5 的 UV 阈值；每日最大值与 isDay 无关）。 */
function getDailyUvLevel(uvIndexMax: number): DailyUvLevel {
  if (uvIndexMax >= 8) return '极高';
  if (uvIndexMax >= 6) return '高';
  if (uvIndexMax >= 3) return '中等';
  return '低';
}

/** 复用既有语义色板（DESIGN §2），且等级文字始终可见，不只靠颜色区分。 */
const UV_LEVEL_CLASS: Record<DailyUvLevel, string> = {
  低: 'text-emerald-600',
  中等: 'text-amber-600',
  高: 'text-orange-600',
  极高: 'text-rose-600',
};

/**
 * 日出/日落挂钟时间：先用公共 `extractHHmm` 取 HH:mm，再校验 ISO 形态与 24 小时制合法性，
 * 缺失或非法（空串、非日期时间、25:99 等）统一回退 `--:--`。
 */
function formatSunTime(value: unknown): string {
  if (typeof value !== 'string') return '--:--';
  if (!/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d/.test(value)) return '--:--';
  const hhmm = extractHHmm(value);
  return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(hhmm) ? hhmm : '--:--';
}

interface ParsedDate {
  weekday: string;
  monthDay: string;
}

/**
 * 只按 ISO 日期字符串解析日期与星期：使用 Date.UTC 计算星期，避免浏览器本地时区偏移。
 */
function parseDateParts(date: string): ParsedDate {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(date ?? '');
  if (!match) return { weekday: '星期未知', monthDay: date?.trim() || '日期未知' };
  const year = Number(match[1]);
  const month = Number(match[2]);
  const dayOfMonth = Number(match[3]);
  const utc = new Date(Date.UTC(year, month - 1, dayOfMonth));
  if (
    Number.isNaN(utc.getTime()) ||
    utc.getUTCFullYear() !== year ||
    utc.getUTCMonth() !== month - 1 ||
    utc.getUTCDate() !== dayOfMonth
  ) {
    return { weekday: '星期未知', monthDay: date?.trim() || '日期未知' };
  }
  return {
    weekday: WEEKDAY_LABELS[utc.getUTCDay()] ?? '',
    monthDay: `${month}月${dayOfMonth}日`,
  };
}

/**
 * 未来 7 日跑步预报：日期/星期、天气图标 + 中文、评级徽章、降水概率、风速、
 * 当日最大 UV（数值 + 等级文字）、日出–日落、最低~最高温视觉温度条；空数组为友好空态。
 */
export function DailyForecast({ days }: DailyForecastProps) {
  const visibleDays = Array.isArray(days) ? days.slice(0, MAX_DAYS) : [];

  let globalMin = Number.POSITIVE_INFINITY;
  let globalMax = Number.NEGATIVE_INFINITY;
  for (const assessment of visibleDays) {
    for (const value of [assessment.day.tempMinC, assessment.day.tempMaxC]) {
      if (Number.isFinite(value)) {
        if (value < globalMin) globalMin = value;
        if (value > globalMax) globalMax = value;
      }
    }
  }
  const hasScale = Number.isFinite(globalMin) && Number.isFinite(globalMax);
  const scaleSpan = hasScale ? globalMax - globalMin : 0;

  return (
    <section
      aria-label="未来 7 日跑步预报"
      className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="flex items-center gap-2">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
          <CalendarDays className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">未来 7 日跑步预报</h2>
          <p className="mt-0.5 text-xs text-slate-500">每日综合跑况评级，提前安排训练日</p>
        </div>
      </div>

      {visibleDays.length === 0 ? (
        <div className="mt-4 flex flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-8 text-center">
          <CloudOff className="h-6 w-6 text-slate-400" aria-hidden="true" />
          <p className="text-sm font-medium text-slate-600">暂无未来 7 日预报数据</p>
          <p className="text-xs leading-relaxed text-slate-500">天气数据加载后，这里会展示未来 7 天的跑步评级。</p>
        </div>
      ) : (
        <div className="mt-4">
          <div
            className={`hidden border-b border-slate-100 pb-2 text-xs font-medium text-slate-400 ${DESKTOP_ROW_GRID}`}
            aria-hidden="true"
          >
            <span>日期</span>
            <span>天气</span>
            <span>跑况</span>
            <span>降水</span>
            <span>风速</span>
            <span>紫外线 / 日照</span>
            <span>温度范围</span>
          </div>

          <ol className="divide-y divide-slate-100">
            {visibleDays.map((assessment, index) => {
              const { day } = assessment;
              const weatherInfo = getWeatherInfo(day.weatherCode);
              const parsed = parseDateParts(day.date);
              const minTemp = day.tempMinC;
              const maxTemp = day.tempMaxC;
              const tempsFinite = Number.isFinite(minTemp) && Number.isFinite(maxTemp);

              let leftPct = 0;
              let widthPct = 100;
              if (tempsFinite && hasScale) {
                const low = Math.min(minTemp, maxTemp);
                const high = Math.max(minTemp, maxTemp);
                if (scaleSpan > 0) {
                  leftPct = ((low - globalMin) / scaleSpan) * 100;
                  widthPct = ((high - low) / scaleSpan) * 100;
                }
                leftPct = Math.min(100, Math.max(0, leftPct));
                widthPct = Math.min(100 - leftPct, Math.max(widthPct, 6));
              }

              const tempLabel = tempsFinite
                ? `最低 ${formatNumber(minTemp, 0)}°C，最高 ${formatNumber(maxTemp, 0)}°C`
                : '温度数据暂缺';
              const uvFinite = Number.isFinite(day.uvIndexMax);
              const uvValue = uvFinite ? formatNumber(day.uvIndexMax, 1) : '--';
              const uvLevel = uvFinite ? getDailyUvLevel(day.uvIndexMax) : null;
              const sunriseText = formatSunTime(day.sunrise);
              const sunsetText = formatSunTime(day.sunset);
              const daylightText = `${sunriseText}–${sunsetText}`;

              return (
                <li key={`${day.date}-${index}`} className="py-3 first:pt-3 last:pb-0">
                  <div className={`flex flex-col gap-2.5 ${DESKTOP_ROW_GRID}`}>
                    <div className="flex items-center justify-between gap-2 md:block">
                      <time
                        dateTime={day.date}
                        className="flex items-baseline gap-2 md:flex-col md:items-start md:gap-0.5"
                      >
                        <span className="text-sm font-semibold text-slate-900">{parsed.weekday}</span>
                        <span className="text-xs text-slate-500 tabular-nums">{parsed.monthDay}</span>
                      </time>
                      <div className="md:hidden">
                        <GradeBadge grade={assessment.grade} label={assessment.gradeLabel} score={assessment.score} />
                      </div>
                    </div>

                    <div className="flex min-w-0 items-center gap-2">
                      <WeatherIcon kind={weatherInfo.icon} isDay className="h-5 w-5 shrink-0 text-sky-600" />
                      <span className="min-w-0 truncate text-sm text-slate-700" title={weatherInfo.label}>
                        {weatherInfo.label}
                      </span>
                    </div>

                    <div className="hidden md:flex">
                      <GradeBadge grade={assessment.grade} label={assessment.gradeLabel} score={assessment.score} />
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 md:contents">
                      <span className="inline-flex items-center gap-1 whitespace-nowrap tabular-nums">
                        <Droplet className="h-3.5 w-3.5 shrink-0 text-sky-500" aria-hidden="true" />
                        <span>降水 {formatNumber(day.precipitationProbabilityMax, 0)}%</span>
                      </span>
                      <span className="inline-flex items-center gap-1 whitespace-nowrap tabular-nums">
                        <Wind className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                        <span>风 {formatNumber(day.windSpeedMaxKmh, 0)} km/h</span>
                      </span>
                      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 md:flex-col md:items-start md:gap-x-0 md:gap-y-0.5">
                        <span
                          className="inline-flex items-center gap-1 whitespace-nowrap text-xs tabular-nums"
                          title={`当日最大 UV ${uvValue}${uvLevel ? `（${uvLevel}）` : ''}`}
                        >
                          <SunMedium className="h-3.5 w-3.5 shrink-0 text-amber-500" aria-hidden="true" />
                          <span className="sr-only">当日最大 </span>
                          <span>UV</span>{' '}
                          <span className={uvFinite ? 'font-medium text-slate-700' : 'text-slate-500'}>
                            {uvValue}
                          </span>
                          {uvLevel ? (
                            <>
                              {' '}
                              <span aria-hidden="true" className="text-slate-400">
                                ·
                              </span>{' '}
                              <span className={`font-medium ${UV_LEVEL_CLASS[uvLevel]}`}>{uvLevel}</span>
                            </>
                          ) : null}
                        </span>
                        <span
                          className="inline-flex items-center gap-1 whitespace-nowrap text-xs tabular-nums"
                          title={`日出 ${sunriseText}，日落 ${sunsetText}`}
                        >
                          <Sunrise className="h-3.5 w-3.5 shrink-0 text-amber-500" aria-hidden="true" />
                          <span className="sr-only">日出–日落 </span>
                          <span className="text-slate-500 md:hidden">日照 </span>
                          <span>{daylightText}</span>
                        </span>
                      </div>
                      <div
                        className="flex w-full min-w-0 items-center gap-2 md:w-auto"
                        role="img"
                        aria-label={tempLabel}
                      >
                        {tempsFinite ? (
                          <>
                            <span className="shrink-0 text-xs text-slate-500 tabular-nums">
                              {formatNumber(minTemp, 0)}°
                            </span>
                            <span
                              className="relative h-1.5 min-w-[2rem] flex-1 overflow-hidden rounded-full bg-slate-100"
                              aria-hidden="true"
                            >
                              <span
                                className="absolute inset-y-0 rounded-full bg-gradient-to-r from-sky-400 to-orange-400"
                                style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                              />
                            </span>
                            <span className="shrink-0 text-xs text-slate-500 tabular-nums">
                              {formatNumber(maxTemp, 0)}°
                            </span>
                          </>
                        ) : (
                          <span className="text-xs text-slate-400">温度暂缺</span>
                        )}
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </section>
  );
}
