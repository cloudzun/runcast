/**
 * 城市领域契约（SPEC §3.1）。T-001 创建，后续任务不得改名或删除字段。
 */
export interface City {
  /** 稳定唯一标识，格式如 "preset:beijing" 或 "geo:1816670" 或 "coord:39.90_116.41" */
  id: string;
  /** 展示名，如 "北京" */
  name: string;
  /** 省/州/直辖市，如 "北京市"、"广东省" */
  admin1?: string;
  /** 国家名，如 "中国"、"日本" */
  country: string;
  /** ISO 国家码，如 "CN" */
  countryCode?: string;
  latitude: number;
  longitude: number;
  timezone?: string;
}
