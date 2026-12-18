import { useMemo, useState, type ReactNode } from 'react';
import {
  Clock,
  CloudOff,
  Gauge,
  GlassWater,
  Info,
  RefreshCw,
  Shirt,
  TriangleAlert,
  X,
} from 'lucide-react';
import type {
  City,
  DailyWeather,
  FactorSeverity,
  HourlyRunAssessment,
  RunOverview,
  WeatherBundle,
} from '@/types';
import {
  AdvicePanel,
  AirQualityCard,
  BestWindowCard,
  CityManager,
  DailyForecast,
  GradeBadge,
  HourlyTimeline,
  ScoreGauge,
  Skeleton,
  WeatherMetricsGrid,
} from '@/components';
import { PRESET_CITIES, getWeatherInfo } from '@/constants';
import {
  calculatePaceImpact,
  getDaylightLabel,
  recommendGear,
  recommendHydration,
} from '@/engine';
import { useCities, useWeatherData } from '@/hooks';
import { extractHHmm } from '@/utils/format';

const BANNER_DISMISS_CLASS =
  'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current focus-visible:ring-offset-2';

const FACTOR_DOT_CLASS: Record<FactorSeverity, string> = {
  positive: 'bg-emerald-500',
  neutral: 'bg-slate-400',
  warning: 'bg-amber-500',
  danger: 'bg-rose-500',
};

function formatMetric(value: number, digits = 0): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  if (digits > 0) return String(Number(value.toFixed(digits)));
  return String(Math.round(value));
}

/* -------------------------------------------------------------------------- */
/* Status banners                                                              */
/* -------------------------------------------------------------------------- */

function SafetyAlertBanner({ message }: { message: string }) {
  return (
    <div
      role="alert"
      data-testid="safety-alert-banner"
      className="flex items-start gap-2.5 rounded-2xl border border-rose-700 bg-rose-700 px-4 py-3 text-white shadow-sm"
    >
      <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-sm font-semibold">户外跑步安全警示</p>
        <p className="mt-0.5 break-words text-sm leading-relaxed">{message}</p>
      </div>
    </div>
  );
}

function StaleCacheBanner() {
  return (
    <div
      role="status"
      data-testid="stale-cache-banner"
      className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900"
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <p className="min-w-0 break-words text-sm leading-relaxed">
        当前为缓存数据（可能不是最新天气）；网络恢复后请点击刷新获取最新数据。
      </p>
    </div>
  );
}

function AqiDegradedBanner() {
  return (
    <div
      role="status"
      data-testid="aqi-degraded-banner"
      className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900"
    >
      <CloudOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <p className="min-w-0 break-words text-sm leading-relaxed">
        空气质量数据暂时不可用，当前跑步评分未计入 AQI 影响；天气实况、穿衣与配速建议仍可正常使用。
      </p>
    </div>
  );
}

function LocateErrorBanner({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  return (
    <div
      role="alert"
      data-testid="locate-error-banner"
      className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-rose-800"
    >
      <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <p className="min-w-0 flex-1 break-words text-sm leading-relaxed">{message}</p>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="关闭定位失败提示"
        data-testid="locate-error-dismiss"
        className={BANNER_DISMISS_CLASS}
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

function FavoriteErrorBanner({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  return (
    <div
      role="alert"
      data-testid="favorite-error-banner"
      className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900"
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <p className="min-w-0 flex-1 break-words text-sm leading-relaxed">{message}</p>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="关闭收藏提示"
        data-testid="favorite-error-dismiss"
        className={BANNER_DISMISS_CLASS}
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

function RefreshErrorBanner({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div
      role="alert"
      data-testid="refresh-error-banner"
      className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-rose-800"
    >
      <p className="flex min-w-0 flex-1 basis-60 items-start gap-2 text-sm leading-relaxed">
        <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="min-w-0 break-words">
          <span className="font-semibold">刷新失败：</span>
          {message}
          <span className="mt-0.5 block text-xs text-rose-700">
            当前仍显示上一次成功获取的数据。
          </span>
        </span>
      </p>
      <button
        type="button"
        onClick={onRetry}
        data-testid="refresh-retry-button"
        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2"
      >
        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
        重试
      </button>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Loading skeleton / error state                                              */
/* -------------------------------------------------------------------------- */

function DashboardSkeleton() {
  return (
    <div
      data-testid="app-loading"
      role="status"
      aria-live="polite"
      aria-label="正在加载天气与跑步建议"
      className="space-y-4 lg:space-y-5"
    >
      <span className="sr-only">正在加载天气与跑步建议…</span>

      {/* Hero: ScoreGauge + BestWindowCard */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5">
        <div className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6 lg:col-span-7">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 flex-1 space-y-3">
              <Skeleton className="h-3 w-28" />
              <Skeleton className="h-7 w-36" />
              <Skeleton className="h-12 w-28" />
              <Skeleton className="h-4 w-44" />
            </div>
            <Skeleton className="h-28 w-28 shrink-0 rounded-full sm:h-36 sm:w-36" />
          </div>
          <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
            <Skeleton className="h-6 w-24 rounded-full" />
            <Skeleton className="h-6 w-28 rounded-full" />
            <Skeleton className="h-6 w-20 rounded-full" />
            <Skeleton className="h-6 w-24 rounded-full" />
          </div>
        </div>
        <div className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6 lg:col-span-5">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="mt-2 h-7 w-52 max-w-full" />
          <div className="mt-4 flex gap-2">
            <Skeleton className="h-6 w-24 rounded-full" />
            <Skeleton className="h-6 w-24 rounded-full" />
          </div>
          <Skeleton className="mt-4 h-28 w-full rounded-xl" />
          <Skeleton className="mt-3 h-28 w-full rounded-xl" />
        </div>
      </div>

      {/* AdvicePanel + AirQualityCard / WeatherMetricsGrid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5">
        <div className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6 lg:col-span-8">
          <div className="flex items-center gap-3">
            <Skeleton className="h-9 w-9 shrink-0 rounded-xl" />
            <div className="space-y-1.5">
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-3 w-44" />
            </div>
          </div>
          <div className="mt-5 space-y-4">
            <div className="space-y-2">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-4/5" />
            </div>
            <div className="space-y-2 border-t border-slate-100 pt-4">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-2/3" />
            </div>
            <div className="space-y-2 border-t border-slate-100 pt-4">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-9 w-full max-w-sm rounded-xl" />
            </div>
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-4 lg:gap-5">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-center gap-2">
              <Skeleton className="h-8 w-8 shrink-0 rounded-xl" />
              <Skeleton className="h-5 w-24" />
            </div>
            <Skeleton className="mt-4 h-10 w-28" />
            <Skeleton className="mt-3 h-2 w-full rounded-full" />
            <div className="mt-4 grid grid-cols-3 gap-2">
              <Skeleton className="h-12 w-full rounded-xl" />
              <Skeleton className="h-12 w-full rounded-xl" />
              <Skeleton className="h-12 w-full rounded-xl" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
            {Array.from({ length: 6 }, (_, index) => (
              <Skeleton key={index} className="h-24 w-full rounded-xl" />
            ))}
          </div>
        </div>
      </div>

      {/* Hourly timeline */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="mt-2 h-3 w-56 max-w-full" />
        <div className="mt-4 flex gap-2 overflow-hidden">
          {Array.from({ length: 7 }, (_, index) => (
            <Skeleton key={index} className="h-44 w-[7.5rem] shrink-0 rounded-xl" />
          ))}
        </div>
      </div>

      {/* Daily forecast */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-center gap-2">
          <Skeleton className="h-8 w-8 shrink-0 rounded-xl" />
          <div className="space-y-1.5">
            <Skeleton className="h-5 w-36" />
            <Skeleton className="h-3 w-48" />
          </div>
        </div>
        <div className="mt-4 space-y-2.5">
          {Array.from({ length: 5 }, (_, index) => (
            <Skeleton key={index} className="h-11 w-full rounded-xl" />
          ))}
        </div>
      </div>
    </div>
  );
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <section
      data-testid="app-error"
      role="alert"
      className="rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-sm sm:p-10"
    >
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
        <TriangleAlert className="h-6 w-6" aria-hidden="true" />
      </span>
      <h2 className="mt-4 text-lg font-bold tracking-tight text-slate-900">天气数据加载失败</h2>
      <p className="mx-auto mt-2 max-w-lg break-words text-sm leading-relaxed text-slate-600">
        {message}
      </p>
      <button
        type="button"
        onClick={onRetry}
        data-testid="app-retry-button"
        className="mt-5 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-sky-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-sky-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2"
      >
        <RefreshCw className="h-4 w-4" aria-hidden="true" />
        重试
      </button>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Selected hour detail strip (rendered by App per ADR-008)                    */
/* -------------------------------------------------------------------------- */

interface SelectedHourDetailProps {
  assessment: HourlyRunAssessment;
  index: number;
}

function SelectedHourDetail({ assessment, index }: SelectedHourDetailProps) {
  const { hour, scoreResult, daylightPhase } = assessment;

  // Pure engine helpers give per-hour gear / hydration / heat-load quick views.
  const gear = recommendGear(hour);
  const hydration = recommendHydration(hour);
  const paceImpact = calculatePaceImpact(hour.temperatureC, hour.dewPointC);

  const weatherLabel = getWeatherInfo(hour.weatherCode).label;
  const timeLabel = extractHHmm(hour.time);
  const daylightLabel = getDaylightLabel(daylightPhase);

  const aqiValue = hour.airQuality?.usAqi;

  const [slowLow, slowHigh] = paceImpact.slowdownPctRange;
  const hasSlowdown =
    Number.isFinite(slowLow) && Number.isFinite(slowHigh) && (slowLow > 0 || slowHigh > 0);

  const metrics: Array<{ label: string; value: string }> = [
    { label: '体感', value: `${formatMetric(hour.apparentTemperatureC)}°C` },
    { label: '露点', value: `${formatMetric(hour.dewPointC)}°C` },
    { label: 'UV', value: formatMetric(hour.uvIndex) },
    {
      label: 'AQI',
      value:
        typeof aqiValue === 'number' && Number.isFinite(aqiValue)
          ? formatMetric(aqiValue)
          : '暂缺',
    },
    { label: '降水概率', value: `${formatMetric(hour.precipitationProbability)}%` },
    { label: '风速', value: `${formatMetric(hour.windSpeedKmh)} km/h` },
  ];

  const factors = Array.isArray(scoreResult.factors) ? scoreResult.factors : [];

  return (
    <section
      data-testid="selected-hour-detail"
      data-selected-index={index}
      data-selected-time={hour.time}
      aria-label={`${timeLabel} 选中小时跑步简报`}
      className="rounded-2xl border border-sky-200 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0" aria-live="polite" aria-atomic="true">
          <p className="text-xs font-semibold tracking-wide text-sky-600">选中小时详情</p>
          <h2 className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
            <Clock className="h-5 w-5 shrink-0 text-sky-600" aria-hidden="true" />
            <span className="tabular-nums">{timeLabel}</span>
            <span className="break-words text-sm font-medium text-slate-500">
              {weatherLabel} · {daylightLabel}
            </span>
          </h2>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <span className="text-xs text-slate-500">跑步适宜度</span>
          <GradeBadge
            grade={scoreResult.grade}
            label={scoreResult.gradeLabel}
            score={scoreResult.score}
            size="md"
          />
        </div>
      </div>

      <dl
        data-testid="selected-hour-metrics"
        className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6"
      >
        {metrics.map((metric) => (
          <div
            key={metric.label}
            className="min-w-0 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2.5"
          >
            <dt className="text-xs text-slate-500">{metric.label}</dt>
            <dd className="mt-0.5 break-words text-sm font-semibold text-slate-900 tabular-nums">
              {metric.value}
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
        <div
          data-testid="selected-hour-gear"
          className="min-w-0 rounded-xl border border-slate-200/80 bg-white p-3.5"
        >
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
            <Shirt className="h-4 w-4 shrink-0 text-sky-600" aria-hidden="true" />
            该小时穿衣速览
          </h3>
          <p className="mt-1.5 break-words text-sm leading-relaxed text-slate-700">
            {gear.headline}
          </p>
          <p className="mt-1 break-words text-xs leading-relaxed text-slate-500">
            上装：{gear.tops.join(' / ')}；下装：{gear.bottoms.join(' / ')}
          </p>
        </div>

        <div
          data-testid="selected-hour-hydration"
          className="min-w-0 rounded-xl border border-slate-200/80 bg-white p-3.5"
        >
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
            <GlassWater className="h-4 w-4 shrink-0 text-sky-600" aria-hidden="true" />
            该小时补水速览
          </h3>
          <p className="mt-1.5 break-words text-sm font-semibold text-slate-900 tabular-nums">
            {hydration.waterPerHourMl}
          </p>
          <p className="mt-1 break-words text-xs leading-relaxed text-slate-500">
            {hydration.needElectrolytes ? '建议补充电解质' : '一般无需额外电解质'} · UV{' '}
            {hydration.uvLevelLabel}
          </p>
          <p className="mt-1 break-words text-xs leading-relaxed text-slate-500">
            {hydration.sunProtectionNote}
          </p>
        </div>

        <div
          data-testid="selected-hour-heat"
          className="min-w-0 rounded-xl border border-slate-200/80 bg-white p-3.5"
        >
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
            <Gauge className="h-4 w-4 shrink-0 text-sky-600" aria-hidden="true" />
            该小时热负荷速览
          </h3>
          <p className="mt-1.5 break-words text-sm font-semibold text-slate-900 tabular-nums">
            热负荷指数 {formatMetric(paceImpact.heatLoadIndex, 1)}°C · {paceImpact.levelLabel}
          </p>
          <p className="mt-1 break-words text-xs font-medium text-slate-700 tabular-nums">
            {hasSlowdown
              ? `预计掉速 ${formatMetric(slowLow)}%–${formatMetric(slowHigh)}%`
              : '无显著掉速'}
          </p>
          <p className="mt-1 break-words text-xs leading-relaxed text-slate-500">
            {paceImpact.advice}
          </p>
        </div>
      </div>

      <div className="mt-4 border-t border-slate-100 pt-4">
        <h3 className="text-xs font-semibold tracking-wide text-slate-500">评分影响因子</h3>
        {factors.length === 0 ? (
          <p className="mt-2 text-xs text-slate-500">暂无因子信息</p>
        ) : (
          <ul
            data-testid="selected-hour-factors"
            aria-label={`${timeLabel} 评分影响因子`}
            className="mt-2 flex flex-wrap gap-1.5"
          >
            {factors.map((factor) => (
              <li
                key={factor.category}
                title={factor.detail}
                className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700"
              >
                <span
                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${FACTOR_DOT_CLASS[factor.severity] ?? 'bg-slate-400'}`}
                  aria-hidden="true"
                />
                <span className="font-medium">{factor.label}</span>
                <span className="shrink-0 tabular-nums text-slate-500">
                  {factor.penalty > 0 ? `-${formatMetric(factor.penalty)} 分` : '无扣分'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Dashboard                                                                   */
/* -------------------------------------------------------------------------- */

interface RunCastDashboardProps {
  city: City;
  bundle: WeatherBundle;
  overview: RunOverview;
  todayDaily?: DailyWeather;
  selectedIndex: number;
  onSelectIndex: (index: number) => void;
}

function RunCastDashboard({
  city,
  bundle,
  overview,
  todayDaily,
  selectedIndex,
  onSelectIndex,
}: RunCastDashboardProps) {
  const hours = overview.next24Hours;
  const safeIndex = hours.length === 0 ? 0 : Math.min(Math.max(0, selectedIndex), hours.length - 1);
  const selectedAssessment = hours.length > 0 ? hours[safeIndex] : null;

  return (
    <div data-testid="weather-dashboard" className="space-y-4 lg:space-y-5">
      {/* Screen 1: Hero — ScoreGauge (7 cols) + BestWindowCard (5 cols) */}
      <div data-testid="hero-section" className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5">
        <div data-testid="hero-score" className="min-w-0 lg:col-span-7 [&>section]:h-full">
          <ScoreGauge
            city={city}
            current={bundle.current}
            todayDaily={todayDaily}
            scoreResult={overview.currentScore}
          />
        </div>
        <div data-testid="hero-best-window" className="min-w-0 lg:col-span-5">
          <BestWindowCard
            windows={overview.bestWindows}
            allWindowsPoor={overview.allWindowsPoor}
            sunrise={todayDaily?.sunrise}
            sunset={todayDaily?.sunset}
          />
        </div>
      </div>

      {/* Screen 2: AdvicePanel (8 cols, single grid item) + AQ / metrics stacked (4 cols) */}
      <div
        data-testid="decision-section"
        className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5"
      >
        <div data-testid="decision-advice" className="min-w-0 lg:col-span-8 [&>section]:h-full">
          <AdvicePanel
            gear={overview.gear}
            hydration={overview.hydration}
            paceImpact={overview.paceImpact}
          />
        </div>
        <div
          data-testid="decision-side"
          className="flex min-w-0 flex-col gap-4 lg:col-span-4 lg:gap-5"
        >
          <AirQualityCard
            airQuality={bundle.current.airQuality}
            available={bundle.airQualityAvailable}
          />
          <WeatherMetricsGrid current={bundle.current} todayDaily={todayDaily} />
        </div>
      </div>

      {/* Screen 3: Hourly timeline + App-owned selected-hour detail strip */}
      <div data-testid="hourly-section" className="min-w-0 space-y-4 lg:space-y-5">
        <HourlyTimeline
          hours={hours}
          selectedIndex={safeIndex}
          onSelectIndex={onSelectIndex}
        />
        {selectedAssessment ? (
          <SelectedHourDetail assessment={selectedAssessment} index={safeIndex} />
        ) : (
          <p
            data-testid="selected-hour-empty"
            role="status"
            className="rounded-2xl border border-dashed border-slate-200 bg-white px-4 py-4 text-center text-sm text-slate-500"
          >
            暂无逐时预报数据，暂时无法展示选中小时详情。
          </p>
        )}
      </div>

      {/* Screen 4: 7-day forecast */}
      <div data-testid="daily-section" className="min-w-0">
        <DailyForecast days={overview.dailyAssessments} />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* App                                                                         */
/* -------------------------------------------------------------------------- */

export default function App() {
  const {
    currentCity,
    favorites,
    isFavorite,
    isLocating,
    locateError,
    favoriteError,
    selectCity,
    toggleFavorite,
    locateMe,
    clearLocateError,
    clearFavoriteError,
    searchCities,
  } = useCities();

  const {
    bundle,
    overview,
    loading,
    refreshing,
    error,
    isStale,
    airQualityAvailable,
    lastUpdatedAt,
    refresh,
    retry,
  } = useWeatherData(currentCity);

  // Selection is stored by cityId + hour ISO time (ADR-014 / P2-2) and cleared on city
  // switches, preventing A→B→A rebound and keeping the chosen clock hour across refreshes.
  const [selection, setSelection] = useState<{ cityId: string; time: string } | null>(null);
  const next24Hours = overview?.next24Hours ?? [];
  const selectedIndex = useMemo(() => {
    if (!selection || selection.cityId !== currentCity.id || next24Hours.length === 0) {
      return 0;
    }
    const matched = next24Hours.findIndex((item) => item.hour.time === selection.time);
    return matched >= 0 ? matched : 0;
  }, [selection, currentCity.id, next24Hours]);
  const handleSelectIndex = (index: number) => {
    const target = next24Hours[index];
    if (!target) return;
    setSelection({ cityId: currentCity.id, time: target.hour.time });
  };
  const handleSelectCity = (city: City) => {
    setSelection(null);
    selectCity(city);
  };
  const handleLocateMe = () => {
    setSelection(null);
    void locateMe();
  };

  // Today's daily entry: match by the local date of `current.time`, fall back to daily[0].
  const todayDaily = useMemo<DailyWeather | undefined>(() => {
    if (!bundle) return undefined;
    const dateKey = bundle.current.time.slice(0, 10);
    return bundle.daily.find((day) => day.date === dateKey) ?? bundle.daily[0];
  }, [bundle]);

  const safetyAlert = overview?.currentScore.safetyAlert?.trim() ?? '';
  const hasData = bundle !== null && overview !== null;
  const refreshFailure = hasData && error !== null ? error : null;

  const banners: ReactNode[] = [];
  if (safetyAlert) {
    banners.push(<SafetyAlertBanner key="safety" message={safetyAlert} />);
  }
  if (bundle && isStale) {
    banners.push(<StaleCacheBanner key="stale" />);
  }
  if (bundle && !airQualityAvailable) {
    banners.push(<AqiDegradedBanner key="aqi" />);
  }
  if (locateError) {
    banners.push(
      <LocateErrorBanner key="locate" message={locateError} onDismiss={clearLocateError} />,
    );
  }
  if (favoriteError) {
    banners.push(
      <FavoriteErrorBanner key="favorite" message={favoriteError} onDismiss={clearFavoriteError} />,
    );
  }
  if (refreshFailure) {
    banners.push(<RefreshErrorBanner key="refresh" message={refreshFailure} onRetry={retry} />);
  }

  return (
    <div data-testid="app-root" className="min-h-screen bg-slate-50 text-slate-900">
      <CityManager
        currentCity={currentCity}
        favorites={favorites}
        presetCities={PRESET_CITIES}
        isFavorite={isFavorite}
        isLocating={isLocating}
        isRefreshing={refreshing}
        lastUpdatedAt={lastUpdatedAt}
        onSelectCity={handleSelectCity}
        onToggleFavorite={toggleFavorite}
        onLocateMe={handleLocateMe}
        onRefresh={refresh}
        onSearchCities={searchCities}
      />

      <main
        id="main-content"
        aria-busy={loading || refreshing || undefined}
        className="mx-auto w-full max-w-6xl px-4 py-6"
      >
        <h1 className="sr-only">RunCast 跑者天气 — 实时跑步适宜度与天气建议</h1>

        {banners.length > 0 ? (
          <div data-testid="status-banners" className="mb-4 space-y-3">
            {banners}
          </div>
        ) : null}

        {loading ? (
          <DashboardSkeleton />
        ) : bundle && overview ? (
          <RunCastDashboard
            city={currentCity}
            bundle={bundle}
            overview={overview}
            todayDaily={todayDaily}
            selectedIndex={selectedIndex}
            onSelectIndex={handleSelectIndex}
          />
        ) : error ? (
          <ErrorState message={error} onRetry={retry} />
        ) : (
          <DashboardSkeleton />
        )}
      </main>

      <footer className="mx-auto w-full max-w-6xl px-4 pb-8 text-center text-xs leading-relaxed text-slate-500">
        RunCast · 天气数据来自 Open-Meteo · 评分与建议仅供参考，请结合身体状态与路况安排训练
      </footer>
    </div>
  );
}
