import type { CurrentWeather, HydrationAdvice, HourlyWeather } from '@/types';

/**
 * 补水与防晒建议（SPEC §5.5）。
 *
 * 补水档位按 temperatureC / dewPointC 从高到低匹配；UV 档位按 isDay 与 uvIndex 判定。
 * 纯函数：相同入参永远返回等价结果。
 */
export function recommendHydration(current: CurrentWeather | HourlyWeather): HydrationAdvice {
  const { temperatureC, dewPointC, uvIndex, isDay } = current;

  let waterPerHourMl: string;
  let needElectrolytes: boolean;
  let electrolyteNote: string;

  if (temperatureC >= 28 || dewPointC >= 20) {
    waterPerHourMl = '600–850 ml/小时';
    needElectrolytes = true;
    electrolyteNote = '每 45 分钟补充电解质水或盐丸。';
  } else if (temperatureC >= 22 || dewPointC >= 16) {
    waterPerHourMl = '450–650 ml/小时';
    needElectrolytes = true;
    electrolyteNote = '超过 60 分钟长距离建议补充电解质。';
  } else if (temperatureC >= 12) {
    waterPerHourMl = '300–500 ml/小时';
    needElectrolytes = false;
    electrolyteNote = '超过 75 分钟长跑再补电解质。';
  } else {
    waterPerHourMl = '200–350 ml/小时';
    needElectrolytes = false;
    electrolyteNote = '低温口渴感钝化，跑超 1 小时仍需小口规律补水。';
  }

  let uvLevelLabel: string;
  let sunProtectionNote: string;

  if (!isDay || uvIndex < 3) {
    uvLevelLabel = '低';
    sunProtectionNote = '无需防晒。';
  } else if (uvIndex < 6) {
    uvLevelLabel = '中等';
    sunProtectionNote = '建议涂抹轻薄防汗防晒霜或戴帽。';
  } else if (uvIndex < 8) {
    uvLevelLabel = '高';
    sunProtectionNote = '建议 SPF50+ 运动防汗防晒霜 + 遮阳帽 + 墨镜。';
  } else {
    uvLevelLabel = '极高';
    sunProtectionNote = '强烈建议避开 11:00–15:00 暴晒时段，做好全面物理防晒。';
  }

  return {
    waterPerHourMl,
    needElectrolytes,
    electrolyteNote,
    uvLevelLabel,
    sunProtectionNote,
  };
}
