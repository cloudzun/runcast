import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudHail,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudRainWind,
  CloudSnow,
  CloudSun,
  Moon,
  Sun,
} from 'lucide-react';
import type { WeatherIconKind } from '@/types';

export interface WeatherIconProps {
  kind: WeatherIconKind;
  /** 夜间时太阳 / 少云图标切换为月亮形态（默认按白天处理）。 */
  isDay?: boolean;
  className?: string;
}

/** WMO 天气图标类型 → lucide-react 图标（装饰性，语义由相邻文字提供）。 */
export function WeatherIcon({ kind, isDay = true, className = 'h-6 w-6' }: WeatherIconProps) {
  const iconProps = { className, 'aria-hidden': true, strokeWidth: 1.8 } as const;

  switch (kind) {
    case 'sun':
      return isDay ? <Sun {...iconProps} /> : <Moon {...iconProps} />;
    case 'partly-cloudy':
      return isDay ? <CloudSun {...iconProps} /> : <CloudMoon {...iconProps} />;
    case 'cloudy':
      return <Cloud {...iconProps} />;
    case 'fog':
      return <CloudFog {...iconProps} />;
    case 'drizzle':
      return <CloudDrizzle {...iconProps} />;
    case 'rain':
      return <CloudRain {...iconProps} />;
    case 'heavy-rain':
      return <CloudRainWind {...iconProps} />;
    case 'freezing-rain':
      return <CloudHail {...iconProps} />;
    case 'snow':
      return <CloudSnow {...iconProps} />;
    case 'thunderstorm':
      return <CloudLightning {...iconProps} />;
    default:
      return <Cloud {...iconProps} />;
  }
}
