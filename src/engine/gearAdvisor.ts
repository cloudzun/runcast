import type { CurrentWeather, GearRecommendation, HourlyWeather } from '@/types';

/**
 * 智能分层穿衣与配件建议（SPEC §5.4）。
 *
 * 以 apparentTemperatureC 为主温度，叠加降水、大风、强紫外线与夜间条件。
 * 纯函数：相同入参永远返回等价结果，且每次返回全新的数组对象。
 */
export function recommendGear(current: CurrentWeather | HourlyWeather): GearRecommendation {
  const feelsLike = current.apparentTemperatureC;

  let tops: string[];
  let bottoms: string[];
  let bandNote: string;
  const accessories: string[] = [];

  if (feelsLike >= 24) {
    tops = ['超轻透气背心', '或网眼速干短袖'];
    bottoms = ['竞赛开衩短裤 / 轻量短裤'];
    bandNote = '体感炎热，优先散热透气，及时补水';
  } else if (feelsLike >= 18) {
    tops = ['透气速干短袖'];
    bottoms = ['常规运动短裤'];
    bandNote = '体感温暖，单层速干衣物即可';
  } else if (feelsLike >= 12) {
    tops = ['速干短袖 或 轻薄速干长袖'];
    bottoms = ['运动短裤 或 半弹紧身短裤'];
    bandNote = '体感凉爽，短袖或轻薄长袖都合适';
  } else if (feelsLike >= 6) {
    tops = ['速干长袖', '可选轻量防风马甲'];
    bottoms = ['运动短裤 或 九分紧身裤'];
    bandNote = '体感微凉，热身阶段注意防风';
  } else if (feelsLike >= 0) {
    tops = ['保暖速干长袖打底', '轻量防风夹克'];
    bottoms = ['运动长裤 / 抓绒紧身裤'];
    accessories.push('薄跑步手套', '护耳发带/针织帽');
    bandNote = '体感寒冷，做好头部与手部保暖';
  } else {
    tops = ['保暖排汗内层', '抓绒中层 / 防风软壳外套'];
    bottoms = ['加厚防风保暖紧身裤'];
    accessories.push('防风手套', '保暖帽', '防风脖套（防冷空气呛喉）');
    bandNote = '体感严寒，分层锁温并减少裸露皮肤';
  }

  // 叠加配件规则（按 SPEC §5.4 列举顺序追加）。
  const hasPrecipitation = current.precipitationMm > 0 || current.precipitationProbability >= 50;
  if (hasPrecipitation) {
    accessories.push('带檐防雨帽（防止雨水进眼）', '超轻透气防泼水风壳');
  }

  const hasStrongWind = current.windSpeedKmh >= 22 && feelsLike < 18;
  if (hasStrongWind) {
    accessories.push('轻量防风皮肤衣');
  }

  const hasStrongUv = current.isDay && current.uvIndex >= 6;
  if (hasStrongUv) {
    accessories.push('空顶遮阳帽', '防滑运动墨镜');
  }

  const isNight = !current.isDay;
  if (isNight) {
    accessories.push('反光条/亮色上衣', '夜跑警示灯或头灯');
  }

  const tipParts = [
    '穿衣建议按开跑约 10 分钟身体升温后的体感给出，出门前 5 分钟感到微凉属正常，避免穿得过厚导致热身后闷汗。',
  ];
  if (hasPrecipitation) {
    tipParts.push('有降水，路面湿滑，建议选择防滑跑鞋并避开积水路段。');
  }
  if (current.windSpeedKmh >= 22) {
    tipParts.push('风力较大，迎风路段注意减速，跑完后尽快更换干爽衣物。');
  }
  if (hasStrongUv) {
    tipParts.push('紫外线较强，建议做好防晒并尽量选择阴凉路线。');
  }
  if (isNight) {
    tipParts.push('夜间跑步请穿着反光装备并选择照明良好的路线。');
  }

  return {
    headline: `体感约 ${Math.round(feelsLike)}°C，${bandNote}。`,
    tops,
    bottoms,
    accessories,
    tip: tipParts.join(''),
  };
}
