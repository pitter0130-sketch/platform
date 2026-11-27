/** 业务站点 id / 展示名（与 platform-map 一致）。 */

export const SITE_IDS = ['ayx', 'hth', 'jn', 'ky', 'leyu', 'ml', 'ml2', 'yx'] as const;

export const SITE_LABEL: Record<(typeof SITE_IDS)[number], string> = {
  ayx: '爱游戏',
  hth: '华体会',
  jn: '江南',
  ky: '开云',
  leyu: '乐鱼',
  ml: '米兰',
  ml2: '米兰',
  yx: '爱体育',
};
