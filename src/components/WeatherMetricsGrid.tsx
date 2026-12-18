import type { ReactNode } from 'react';
import { CloudRain, Droplets, SunMedium, Sunrise, Sunset, Thermometer, Wind } from 'lucide-react';
import type { CurrentWeather, DailyWeather } from '@/types';
import { extractHHmm, formatWindDirection, getUvLevelLabel, type UvLevelLabel } from '@/utils/format';
import { formatNumber } from './ui/helpers';

export interface WeatherMetricsGridProps {
  current: CurrentWeather;
  todayDaily?: DailyWeather;
}

function dewPointHint(value: number): string {
  if (!Number.isFinite(value)) return '数据暂缺';
  if (value <= 13) return '干爽舒适';
  if (value <= 18) return '略感闷热';
  if (value <= 22) return '闷热明显';
  return '非常闷热';
}

function humidityHint(value: number): string {
  if (!Number.isFinite(value)) return '数据暂缺';
  if (value < 30) return '空气干燥';
  if (value <= 70) return '湿度适宜';
  return '空气潮湿';
}

const UV_HINT_BY_LEVEL: Record<UvLevelLabel, string> = {
  低: '低 · 无需特别防护',
  中等: '中等 · 建议基础防晒',
  高: '高 · 注意防晒',
  极高: '极高 · 避免正午暴晒',
};

function uvHint(value: number): string {
  if (!Number.isFinite(value)) return '数据暂缺';
  return UV_HINT_BY_LEVEL[getUvLevelLabel(value)];
}

interface MetricCardProps {
  icon: ReactNode;
  label: string;
  children: ReactNode;
  hint?: ReactNode;
}

function MetricCard({ icon, label, children, hint }: MetricCardProps) {
  return (
    <div className="flex h-full min-w-0 flex-col justify-between rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-sm">
      <div>
        <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
          <span className="shrink-0 text-sky-600" aria-hidden="true">
            {icon}
          </span>
          <span className="min-w-0 truncate">{label}</span>
        </div>
        <div className="mt-1.5 break-words text-base font-bold leading-tight text-slate-900 tabular-nums">
          {children}
        </div>
      </div>
      {hint ? (
        <p className="mt-1.5 break-words text-xs leading-snug text-slate-500 tabular-nums">{hint}</p>
      ) : null}
    </div>
  );
}

/**
 * 6 项核心气象微卡片：露点、相对湿度、风速/阵风/风向、UV、降水概率、日出日落。
 * 无 todayDaily 时日出日落使用 `--:--` 占位。
 */
export function WeatherMetricsGrid({ current, todayDaily }: WeatherMetricsGridProps) {
  const sunriseText = extractHHmm(todayDaily?.sunrise ?? '');
  const sunsetText = extractHHmm(todayDaily?.sunset ?? '');
  const windDirection = formatWindDirection(current.windDirectionDeg);
  const normalizedWindDeg = Number.isFinite(current.windDirectionDeg)
    ? Math.round(((current.windDirectionDeg % 360) + 360) % 360) % 360
    : null;

  return (
    <section aria-label="核心气象指标" className="grid flex-1 grid-cols-2 gap-2.5 sm:gap-3">
      <MetricCard
        icon={<Thermometer className="h-3.5 w-3.5" />}
        label="露点温度"
        hint={dewPointHint(current.dewPointC)}
      >
        {formatNumber(current.dewPointC, 0)}°C
      </MetricCard>

      <MetricCard
        icon={<Droplets className="h-3.5 w-3.5" />}
        label="相对湿度"
        hint={humidityHint(current.relativeHumidity)}
      >
        {formatNumber(current.relativeHumidity, 0)}%
      </MetricCard>

      <MetricCard
        icon={<Wind className="h-3.5 w-3.5" />}
        label="风速/阵风/风向"
        hint={
          <>
            <span className="font-medium text-slate-600">{windDirection}</span>
            {normalizedWindDeg !== null ? ` · ${normalizedWindDeg}°` : null} · 阵风{' '}
            {formatNumber(current.windGustsKmh, 0)} km/h
          </>
        }
      >
        {formatNumber(current.windSpeedKmh, 0)} km/h
      </MetricCard>

      <MetricCard
        icon={<SunMedium className="h-3.5 w-3.5" />}
        label="紫外线 UV"
        hint={uvHint(current.uvIndex)}
      >
        {formatNumber(current.uvIndex, 1)}
      </MetricCard>

      <MetricCard
        icon={<CloudRain className="h-3.5 w-3.5" />}
        label="降水概率"
        hint={`降水量 ${formatNumber(current.precipitationMm, 1)} mm`}
      >
        {formatNumber(current.precipitationProbability, 0)}%
      </MetricCard>

      <MetricCard
        icon={<Sunrise className="h-3.5 w-3.5" />}
        label="日出日落"
        hint={todayDaily ? '当地时间' : '今日日照数据暂缺'}
      >
        <div className="flex flex-col gap-0.5 text-sm font-semibold">
          <span className="inline-flex items-center gap-1">
            <Sunrise className="h-3.5 w-3.5 shrink-0 text-amber-500" aria-hidden="true" />
            <span className="text-slate-500">日出</span>
            <span>{sunriseText}</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <Sunset className="h-3.5 w-3.5 shrink-0 text-indigo-500" aria-hidden="true" />
            <span className="text-slate-500">日落</span>
            <span>{sunsetText}</span>
          </span>
        </div>
      </MetricCard>
    </section>
  );
}
