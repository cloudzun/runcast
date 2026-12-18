import { MapPin } from 'lucide-react';
import type { City, CurrentWeather, DailyWeather, FactorSeverity, RunScoreResult } from '@/types';
import { getWeatherInfo } from '@/constants';
import { extractHHmm } from '@/utils/format';
import { GradeBadge } from './ui/GradeBadge';
import { WeatherIcon } from './ui/WeatherIcon';
import { getGradeStyle } from './ui/gradeStyles';
import { clampScore, formatNumber } from './ui/helpers';

export interface ScoreGaugeProps {
  city: City;
  current: CurrentWeather;
  todayDaily?: DailyWeather;
  scoreResult: RunScoreResult;
}

const RING_RADIUS = 54;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const MAX_FACTORS = 4;

const FACTOR_DOT_CLASS: Record<FactorSeverity, string> = {
  positive: 'bg-emerald-500',
  neutral: 'bg-slate-400',
  warning: 'bg-amber-500',
  danger: 'bg-rose-500',
};

const FACTOR_SEVERITY_SR: Record<FactorSeverity, string> = {
  positive: '正面因素',
  neutral: '中性因素',
  warning: '注意事项',
  danger: '风险因素',
};

/**
 * Hero 实况与跑步适宜度：
 * 城市 / 当前时间 / 天气大图标 / 当前温度 / 体感 / 今日高低温 / 中文天气描述
 * + SVG 环形评分（0–100、等级徽章、一句话总结）+ 最多 4 个关键因子标签。
 */
export function ScoreGauge({ city, current, todayDaily, scoreResult }: ScoreGaugeProps) {
  const weatherInfo = getWeatherInfo(current.weatherCode);
  const score = clampScore(scoreResult.score);
  const gradeStyle = getGradeStyle(scoreResult.grade);
  const gradeLabel = scoreResult.gradeLabel?.trim() || gradeStyle.label;
  const summary = scoreResult.summary?.trim() || '暂无评分总结';
  const factors = Array.isArray(scoreResult.factors) ? scoreResult.factors.slice(0, MAX_FACTORS) : [];
  const penaltyDetails = factors
    .filter((factor) => Number.isFinite(factor.penalty) && factor.penalty > 0 && factor.detail?.trim())
    .slice(0, 2);
  const dashOffset = RING_CIRCUMFERENCE * (1 - score / 100);
  const cityName = city.name?.trim() || '当前城市';

  return (
    <section
      aria-label={`${cityName} 实时天气与跑步适宜度`}
      className="flex h-full flex-col justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
          <span className="inline-flex min-w-0 items-center gap-1">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-sky-600" aria-hidden="true" />
            <span className="max-w-[12rem] truncate font-medium text-slate-700" title={cityName}>
              {cityName}
            </span>
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{extractHHmm(current.time ?? '')} 实况</span>
        </div>
        <span className="text-xs font-semibold tracking-wide text-sky-600">实时跑况评估</span>
      </div>

      <div className="grid flex-1 grid-cols-1 items-center gap-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-8">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <WeatherIcon
              kind={weatherInfo.icon}
              isDay={current.isDay}
              className={`h-16 w-16 shrink-0 ${current.isDay ? 'text-amber-500' : 'text-indigo-500'}`}
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
                <p className="text-5xl font-bold leading-none tracking-tight text-slate-900 tabular-nums sm:text-6xl">
                  {formatNumber(current.temperatureC, 0)}
                  <span className="ml-0.5 align-top text-xl font-semibold text-slate-500">°C</span>
                </p>
                <span className="mb-1 inline-flex items-center rounded-full border border-sky-100 bg-sky-50 px-2.5 py-1 text-xs font-medium text-sky-700">
                  {weatherInfo.label}
                </span>
              </div>
              <p className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm text-slate-600">
                <span>
                  体感{' '}
                  <strong className="font-semibold text-slate-900 tabular-nums">
                    {formatNumber(current.apparentTemperatureC, 0)}°C
                  </strong>
                </span>
                {todayDaily ? (
                  <span>
                    今日{' '}
                    <strong className="font-semibold text-slate-900 tabular-nums">
                      最高 {formatNumber(todayDaily.tempMaxC, 0)}° / 最低 {formatNumber(todayDaily.tempMinC, 0)}°
                    </strong>
                  </span>
                ) : (
                  <span className="text-slate-500">今日高低温暂缺</span>
                )}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col items-center gap-2 justify-self-center">
          <div
            className="relative h-36 w-36 sm:h-40 sm:w-40"
            role="img"
            aria-label={`跑步适宜度评分 ${score} 分（满分 100 分），等级：${gradeLabel}`}
          >
            <svg viewBox="0 0 128 128" className="h-full w-full -rotate-90" aria-hidden="true">
              <circle cx="64" cy="64" r={RING_RADIUS} fill="none" strokeWidth="10" className="stroke-slate-100" />
              <circle
                cx="64"
                cy="64"
                r={RING_RADIUS}
                fill="none"
                strokeWidth="10"
                strokeLinecap="round"
                stroke="currentColor"
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={dashOffset}
                className={gradeStyle.text}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center" aria-hidden="true">
              <span className="text-4xl font-bold leading-none tracking-tight text-slate-900 tabular-nums sm:text-[2.75rem]">
                {score}
              </span>
              <span className="mt-1 text-xs text-slate-500 tabular-nums">/ 100 分</span>
            </div>
          </div>
          <GradeBadge grade={scoreResult.grade} label={gradeLabel} size="md" />
          <p className="max-w-[17rem] text-center text-sm leading-relaxed text-slate-600">{summary}</p>
        </div>
      </div>

      {factors.length > 0 ? (
        <div className="border-t border-slate-100 pt-4">
          <ul className="flex flex-wrap gap-2" aria-label="关键影响因子">
            {factors.map((factor, index) => {
              const penalty = Number.isFinite(factor.penalty) ? Math.max(0, Math.round(factor.penalty)) : 0;
              const dotClass = FACTOR_DOT_CLASS[factor.severity] ?? 'bg-slate-400';
              const severityText = FACTOR_SEVERITY_SR[factor.severity] ?? '因素';
              return (
                <li
                  key={`${factor.category}-${index}`}
                  title={factor.detail}
                  className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700"
                >
                  <span className={`h-2 w-2 shrink-0 rounded-full ${dotClass}`} aria-hidden="true" />
                  <span className="min-w-0 truncate font-medium">{factor.label}</span>
                  <span className="shrink-0 tabular-nums text-slate-500">{penalty > 0 ? `−${penalty}` : '0'}</span>
                  <span className="sr-only">
                    {severityText}
                    {penalty > 0 ? `，扣 ${penalty} 分` : '，不扣分'}：{factor.detail}
                  </span>
                </li>
              );
            })}
          </ul>
          {penaltyDetails.length > 0 ? (
            <div
              data-testid="factor-details"
              className={`mt-3 grid grid-cols-1 gap-2 text-xs leading-relaxed text-slate-600 ${
                penaltyDetails.length > 1 ? 'sm:grid-cols-2' : ''
              }`}
            >
              {penaltyDetails.map((factor, index) => (
                <p
                  key={`${factor.category}-detail-${index}`}
                  className="break-words rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2"
                >
                  <span className="font-medium text-slate-700">{factor.label}：</span>
                  {factor.detail}
                </p>
              ))}
            </div>
          ) : null}
        </div>
      ) : (
        <p className="border-t border-slate-100 pt-4 text-xs text-slate-500">暂无关键影响因子说明</p>
      )}
    </section>
  );
}
