import type { City } from '@/types';

/**
 * 预设热门城市（SPEC §7.2 / TASK_BOARD T-001）。
 * 共 8 座，默认城市为北京；所有预设城市统一使用 Asia/Shanghai 时区。
 */

const BEIJING: City = {
  id: 'preset:beijing',
  name: '北京',
  admin1: '北京市',
  country: '中国',
  countryCode: 'CN',
  latitude: 39.9042,
  longitude: 116.4074,
  timezone: 'Asia/Shanghai',
};

export const PRESET_CITIES: City[] = [
  BEIJING,
  {
    id: 'preset:shanghai',
    name: '上海',
    admin1: '上海市',
    country: '中国',
    countryCode: 'CN',
    latitude: 31.2304,
    longitude: 121.4737,
    timezone: 'Asia/Shanghai',
  },
  {
    id: 'preset:guangzhou',
    name: '广州',
    admin1: '广东省',
    country: '中国',
    countryCode: 'CN',
    latitude: 23.1291,
    longitude: 113.2644,
    timezone: 'Asia/Shanghai',
  },
  {
    id: 'preset:shenzhen',
    name: '深圳',
    admin1: '广东省',
    country: '中国',
    countryCode: 'CN',
    latitude: 22.5431,
    longitude: 114.0579,
    timezone: 'Asia/Shanghai',
  },
  {
    id: 'preset:hangzhou',
    name: '杭州',
    admin1: '浙江省',
    country: '中国',
    countryCode: 'CN',
    latitude: 30.2741,
    longitude: 120.1551,
    timezone: 'Asia/Shanghai',
  },
  {
    id: 'preset:chengdu',
    name: '成都',
    admin1: '四川省',
    country: '中国',
    countryCode: 'CN',
    latitude: 30.5728,
    longitude: 104.0668,
    timezone: 'Asia/Shanghai',
  },
  {
    id: 'preset:xian',
    name: '西安',
    admin1: '陕西省',
    country: '中国',
    countryCode: 'CN',
    latitude: 34.3416,
    longitude: 108.9398,
    timezone: 'Asia/Shanghai',
  },
  {
    id: 'preset:nanjing',
    name: '南京',
    admin1: '江苏省',
    country: '中国',
    countryCode: 'CN',
    latitude: 32.0603,
    longitude: 118.7969,
    timezone: 'Asia/Shanghai',
  },
];

/** 默认城市：北京（SPEC §7.2 / PRD F7）。 */
export const DEFAULT_CITY: City = BEIJING;
