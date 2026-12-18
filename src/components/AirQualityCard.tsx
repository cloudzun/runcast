import { CloudOff, Leaf, TriangleAlert, Wind } from 'lucide-react';
import type { AirQualityPoint } from '@/types';
import { getAqiStyle } from './ui/aqi';
import { formatNumber } from './ui/helpers';

export interface AirQualityCardProps {
  airQuality: AirQualityPoint | null;
  available: boolean;
}

function getAqiNarrative(aqi: number): string {
  if (aqi <= 50) return '空气清新，适合有氧拉练，呼吸畅快。';
  if (aqi <= 100) return '空气质量可接受，大多数跑者可正常进行户外训练。';
  if (aqi <= 150) return '敏感跑者建议降低强度、缩短户外运动时长。';
  if (aqi <= 200) return '建议减少户外跑量，敏感人群改为室内训练。';
  if (aqi <= 300) return '空气质量明显下降，建议暂停户外跑步，改用室内跑步机。';
  return '空气污染严重，请勿户外跑步，建议留在室内。';
}

function pollutantText(value: number | null): string {
  return value != null && Number.isFinite(value) ? formatNumber(value, 1) : '—';
}

/**
 * 空气质量专项卡片：US AQI + 等级标签 + PM2.5 / PM10 / O3 + 跑者呼吸提示。
 * `available === false` 或数据缺失时展示「空气质量数据暂缺」降级态，不抛出异常。
 */
export function AirQualityCard({ airQuality, available }: AirQualityCardProps) {
  const point = available === true ? airQuality : null;
  const rawAqi = point?.usAqi;
  const aqi = typeof rawAqi === 'number' && Number.isFinite(rawAqi) ? Math.max(0, rawAqi) : null;
  const aqiStyle = aqi != null ? getAqiStyle(aqi) : null;
  const aqiProgress = aqi != null ? Math.min(100, Math.max(0, (aqi / 500) * 100)) : 0;
  const ozone = point?.ozone ?? null;
  const ozoneHigh = ozone != null && Number.isFinite(ozone) && ozone >= 160;
  const narrative = aqi != null ? getAqiNarrative(aqi) : null;
  const pollutantItems = [
    { label: 'PM2.5', value: point?.pm25 ?? null },
    { label: 'PM10', value: point?.pm10 ?? null },
    { label: '臭氧 O3', value: ozone },
  ];

  return (
    <section
      aria-label="空气质量"
      className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <Leaf className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">空气质量</h2>
            <p className="text-xs text-slate-500">US AQI · 跑者呼吸参考</p>
          </div>
        </div>
      </div>

      {aqi != null && aqiStyle != null ? (
        <div className={`mt-4 rounded-xl border p-4 ${aqiStyle.bg} ${aqiStyle.border}`}>
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <span className="text-sm font-medium text-slate-600">US AQI</span>
              <span className={`text-4xl font-bold leading-none tabular-nums ${aqiStyle.text}`}>
                {formatNumber(aqi, 0)}
              </span>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border bg-white/70 px-2.5 py-1 text-xs font-semibold ${aqiStyle.text} ${aqiStyle.border}`}
            >
              <span className={`h-2 w-2 rounded-full ${aqiStyle.dot}`} aria-hidden="true" />
              {aqiStyle.label}
            </span>
          </div>
          <div
            role="progressbar"
            aria-label={`US AQI ${formatNumber(aqi, 0)}，空气质量等级：${aqiStyle.label}`}
            aria-valuemin={0}
            aria-valuemax={500}
            aria-valuenow={Math.round(Math.min(500, aqi))}
            className="mt-3 h-2 overflow-hidden rounded-full bg-white/80"
          >
            <div className={`h-full rounded-full ${aqiStyle.bar}`} style={{ width: `${aqiProgress}%` }} />
          </div>
          <p className="mt-1.5 text-xs text-slate-500">US AQI 量程 0–500，数值越低空气越清洁</p>
        </div>
      ) : (
        <div
          role="status"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-dashed border-amber-300 bg-amber-50/70 p-4"
        >
          <CloudOff className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-amber-800">空气质量数据暂缺</p>
            <p className="mt-1 text-xs leading-relaxed text-amber-700">
              空气质量接口暂时不可用或 US AQI 缺失，不影响天气信息与跑步评分的查看。
            </p>
          </div>
        </div>
      )}

      {point != null ? (
        <>
          <dl className="mt-3 grid grid-cols-3 gap-2">
            {pollutantItems.map((item) => (
              <div
                key={item.label}
                className="min-w-0 rounded-xl border border-slate-200/80 bg-slate-50/70 px-2.5 py-2.5 sm:px-3"
              >
                <dt className="truncate text-xs font-medium text-slate-500">{item.label}</dt>
                <dd className="mt-1 break-words text-base font-bold leading-tight text-slate-900 tabular-nums sm:text-lg">
                  {pollutantText(item.value)}
                </dd>
                <dd className="mt-0.5 text-xs text-slate-500">µg/m³</dd>
              </div>
            ))}
          </dl>

          {ozoneHigh ? (
            <div
              role="status"
              className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm leading-relaxed text-rose-800"
            >
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
              <p className="min-w-0 break-words tabular-nums">
                臭氧偏高（O3 {formatNumber(ozone ?? 0, 0)} µg/m³ ≥ 160），易刺激呼吸道，建议改为清晨跑或室内训练。
              </p>
            </div>
          ) : null}

          {narrative ? (
            <div className="mt-3 flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5">
              <Wind className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" aria-hidden="true" />
              <p className="min-w-0 break-words text-sm leading-relaxed text-slate-700">
                <span className="font-semibold text-slate-900">跑者呼吸提示：</span>
                {narrative}
              </p>
            </div>
          ) : null}
        </>
      ) : null}
    </section>
  );
}
