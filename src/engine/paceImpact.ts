import type { PaceImpactResult } from '@/types';

/**
 * 高温高湿配速折损（SPEC §5.6）。
 *
 * heatLoadIndex = Math.round((temperatureC + dewPointC) * 10) / 10（气温 + 露点）。
 * 纯函数：只依赖两个数值入参。
 */
export function calculatePaceImpact(temperatureC: number, dewPointC: number): PaceImpactResult {
  const heatLoadIndex = Math.round((temperatureC + dewPointC) * 10) / 10;

  if (heatLoadIndex < 30) {
    return {
      heatLoadIndex,
      level: 'none',
      levelLabel: '舒适',
      slowdownPctRange: [0, 0],
      advice: '散热条件极佳，可按既定目标配速执行训练。',
    };
  }

  if (heatLoadIndex < 38) {
    return {
      heatLoadIndex,
      level: 'mild',
      levelLabel: '轻度热负荷',
      slowdownPctRange: [1, 3],
      advice: '略感闷热，长距离建议放慢 1%–3% 配速并关注心率。',
    };
  }

  if (heatLoadIndex < 44) {
    return {
      heatLoadIndex,
      level: 'moderate',
      levelLabel: '中度热负荷',
      slowdownPctRange: [3, 6],
      advice: '排汗蒸发受阻，建议主动降速 3%–6%，改用体感/心率控速。',
    };
  }

  if (heatLoadIndex < 50) {
    return {
      heatLoadIndex,
      level: 'high',
      levelLabel: '高度热负荷',
      slowdownPctRange: [6, 10],
      advice: '高热高湿易引发心率漂移，强烈建议降速 6%–10% 并缩短间歇时长。',
    };
  }

  return {
    heatLoadIndex,
    level: 'extreme',
    levelLabel: '极高热风险',
    slowdownPctRange: [10, 15],
    advice: '中暑风险极高，不建议冲配速或长距离，建议改室内跑步机。',
  };
}

// 辅助导出函数（定义在 src/utils/format.ts，由 T-001 创建；此处 re-export 供 T-003 / T-004 使用）。
export { adjustPaceRange, formatPace } from '@/utils/format';
