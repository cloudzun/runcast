import { adjustPaceRange as adjustPaceRangeFromUtils, formatPace as formatPaceFromUtils } from '@/utils/format';
import { adjustPaceRange, calculatePaceImpact, formatPace } from '../paceImpact';

describe('calculatePaceImpact 热负荷分级 (SPEC §5.6)', () => {
  const cases: Array<{
    name: string;
    temperatureC: number;
    dewPointC: number;
    index: number;
    level: string;
    levelLabel: string;
    range: [number, number];
  }> = [
    {
      name: '29°C → none / 舒适',
      temperatureC: 20,
      dewPointC: 9,
      index: 29,
      level: 'none',
      levelLabel: '舒适',
      range: [0, 0],
    },
    {
      name: '负值 → none',
      temperatureC: -5,
      dewPointC: -10,
      index: -15,
      level: 'none',
      levelLabel: '舒适',
      range: [0, 0],
    },
    {
      name: '30°C 下边界 → mild / 轻度热负荷',
      temperatureC: 20,
      dewPointC: 10,
      index: 30,
      level: 'mild',
      levelLabel: '轻度热负荷',
      range: [1, 3],
    },
    {
      name: '37.9°C → mild',
      temperatureC: 24,
      dewPointC: 13.9,
      index: 37.9,
      level: 'mild',
      levelLabel: '轻度热负荷',
      range: [1, 3],
    },
    {
      name: '38°C 下边界 → moderate / 中度热负荷',
      temperatureC: 24,
      dewPointC: 14,
      index: 38,
      level: 'moderate',
      levelLabel: '中度热负荷',
      range: [3, 6],
    },
    {
      name: '43.9°C → moderate',
      temperatureC: 30,
      dewPointC: 13.9,
      index: 43.9,
      level: 'moderate',
      levelLabel: '中度热负荷',
      range: [3, 6],
    },
    {
      name: '44°C 下边界 → high / 高度热负荷',
      temperatureC: 30,
      dewPointC: 14,
      index: 44,
      level: 'high',
      levelLabel: '高度热负荷',
      range: [6, 10],
    },
    {
      name: '49.9°C → high',
      temperatureC: 35,
      dewPointC: 14.9,
      index: 49.9,
      level: 'high',
      levelLabel: '高度热负荷',
      range: [6, 10],
    },
    {
      name: '50°C 下边界 → extreme / 极高热风险',
      temperatureC: 35,
      dewPointC: 15,
      index: 50,
      level: 'extreme',
      levelLabel: '极高热风险',
      range: [10, 15],
    },
    {
      name: '65°C → extreme',
      temperatureC: 40,
      dewPointC: 25,
      index: 65,
      level: 'extreme',
      levelLabel: '极高热风险',
      range: [10, 15],
    },
  ];

  it.each(cases)(
    '$name',
    ({ temperatureC, dewPointC, index, level, levelLabel, range }) => {
      const result = calculatePaceImpact(temperatureC, dewPointC);
      expect(result.heatLoadIndex).toBe(index);
      expect(result.level).toBe(level);
      expect(result.levelLabel).toBe(levelLabel);
      expect(result.slowdownPctRange).toEqual(range);
    },
  );

  it('各级 advice 文案逐字匹配 SPEC §5.6', () => {
    expect(calculatePaceImpact(20, 9).advice).toBe('散热条件极佳，可按既定目标配速执行训练。');
    expect(calculatePaceImpact(20, 10).advice).toBe(
      '略感闷热，长距离建议放慢 1%–3% 配速并关注心率。',
    );
    expect(calculatePaceImpact(24, 14).advice).toBe(
      '排汗蒸发受阻，建议主动降速 3%–6%，改用体感/心率控速。',
    );
    expect(calculatePaceImpact(30, 14).advice).toBe(
      '高热高湿易引发心率漂移，强烈建议降速 6%–10% 并缩短间歇时长。',
    );
    expect(calculatePaceImpact(35, 15).advice).toBe(
      '中暑风险极高，不建议冲配速或长距离，建议改室内跑步机。',
    );
  });

  it('advice 中的百分比区间使用 en dash（U+2013）', () => {
    expect(calculatePaceImpact(20, 10).advice).toContain('1%\u20133%');
    expect(calculatePaceImpact(24, 14).advice).toContain('3%\u20136%');
    expect(calculatePaceImpact(30, 14).advice).toContain('6%\u201310%');
  });
});

describe('calculatePaceImpact 热负荷指数取整精度', () => {
  it('先求和再 ×10 四舍五入，再 /10（保留 1 位小数）', () => {
    expect(calculatePaceImpact(20.04, 9.05).heatLoadIndex).toBe(29.1);
    expect(calculatePaceImpact(20.04, 9.05).level).toBe('none');

    expect(calculatePaceImpact(10.05, 19.94).heatLoadIndex).toBe(30);
    expect(calculatePaceImpact(10.05, 19.94).level).toBe('mild');

    // 21.04 + 8.915 = 29.955 → 299.55 → Math.round → 300 → 30 → 恰好进入 mild。
    expect(calculatePaceImpact(21.04, 8.915).heatLoadIndex).toBe(30);
    expect(calculatePaceImpact(21.04, 8.915).level).toBe('mild');

    // 23.33 + 14.67 = 38.00000000000001 → 四舍五入到 38 → moderate。
    expect(calculatePaceImpact(23.33, 14.67).heatLoadIndex).toBe(38);
    expect(calculatePaceImpact(23.33, 14.67).level).toBe('moderate');

    expect(calculatePaceImpact(35.55, 14.5).heatLoadIndex).toBe(50.1);
    expect(calculatePaceImpact(35.55, 14.5).level).toBe('extreme');
  });
});

describe('paceImpact 辅助导出与纯度', () => {
  it('re-export adjustPaceRange / formatPace（与 @/utils/format 为同一函数）', () => {
    expect(adjustPaceRange).toBe(adjustPaceRangeFromUtils);
    expect(formatPace).toBe(formatPaceFromUtils);
  });

  it('配速折损换算与 formatPace 精度可用（en dash 区间）', () => {
    expect(formatPace(330)).toBe('5:30');
    expect(adjustPaceRange(330, calculatePaceImpact(20, 10).slowdownPctRange)).toEqual({
      minSec: 333,
      maxSec: 340,
      formattedRange: '5:33\u20135:40',
    });
    expect(adjustPaceRange(360, calculatePaceImpact(35, 15).slowdownPctRange)).toEqual({
      minSec: 396,
      maxSec: 414,
      formattedRange: '6:36\u20136:54',
    });
    expect(adjustPaceRange(0, [1, 3])).toEqual({
      minSec: 0,
      maxSec: 0,
      formattedRange: '--:--',
    });
  });

  it('纯函数：相同入参返回深相等但全新对象与全新区间数组', () => {
    const first = calculatePaceImpact(26, 16);
    const second = calculatePaceImpact(26, 16);

    expect(second).toEqual(first);
    expect(second).not.toBe(first);
    expect(second.slowdownPctRange).not.toBe(first.slowdownPctRange);

    first.slowdownPctRange[0] = 99;
    expect(calculatePaceImpact(26, 16)).toEqual(second);
  });
});
