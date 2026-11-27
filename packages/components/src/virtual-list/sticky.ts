import type { Virtualizer } from '@tanstack/react-virtual';
import { findActiveIndexInLevel } from './flatten';
import type { FlatRow } from './types';

export type StickyLayer = {
  index: number;
  level: number;
  /** 相对 scroller 顶的 Y（含被顶开） */
  translateY: number;
  size: number;
};

export function estimateAt(estimateHeaderSize: number | number[], level: number) {
  if (typeof estimateHeaderSize === 'number') return estimateHeaderSize;
  return estimateHeaderSize[level] ?? estimateHeaderSize[estimateHeaderSize.length - 1] ?? 36;
}

function startOf(
  virtualizer: Virtualizer<HTMLDivElement, Element>,
  index: number,
  fallback: number,
) {
  return (
    virtualizer.measurementsCache[index]?.start ??
    virtualizer.getOffsetForIndex(index, 'start')?.[0] ??
    fallback
  );
}

function sizeOf(
  virtualizer: Virtualizer<HTMLDivElement, Element>,
  index: number,
  fallback: number,
  sizeCache?: Map<number, number>,
) {
  const cached = sizeCache?.get(index);
  const raw =
    cached != null && cached > 0
      ? cached
      : (virtualizer.measurementsCache[index]?.size ?? fallback);
  // 向上取整，避免亚像素高度叠层后出现 1px 透缝
  return Math.max(1, Math.ceil(raw));
}

function pathOf(rows: FlatRow<unknown>[], index: number): string[] | null {
  const row = rows[index];
  return row?.kind === 'header' ? row.path : null;
}

function underParent(childPath: string[] | null, parentPath: string[] | null) {
  if (!childPath || !parentPath) return false;
  if (childPath.length <= parentPath.length) return false;
  return parentPath.every((key, i) => childPath[i] === key);
}

/**
 * 多级吸顶：
 * 1. 从浅到深选当前头（深层限制在浅层 path 下）
 * 2. 各层基线 top = 更浅层高度之和
 * 3. 同级下一个头逼近时，从该层起整段上推
 *
 * sizeCache：优先用已测到的稳定头高，避免快滑时测量抖动。
 */
export function computeStickyLayers(
  stickyMaxLevel: number | null,
  headersByLevel: Map<number, number[]>,
  rows: FlatRow<unknown>[],
  scrollOffset: number,
  virtualizer: Virtualizer<HTMLDivElement, Element>,
  estimateHeaderSize: number | number[],
  sizeCache?: Map<number, number>,
): StickyLayer[] {
  if (stickyMaxLevel == null || stickyMaxLevel <= 0 || headersByLevel.size === 0) return [];

  const levels = [...headersByLevel.keys()]
    .filter((level) => level < stickyMaxLevel)
    .sort((a, b) => a - b);

  const getStart = (index: number) => {
    const row = rows[index];
    const level = row?.kind === 'header' ? row.level : 0;
    return startOf(virtualizer, index, index * estimateAt(estimateHeaderSize, level));
  };

  type Cand = { level: number; index: number; start: number; size: number; path: string[] };
  const cands: Cand[] = [];

  for (const level of levels) {
    const indexes = headersByLevel.get(level) ?? [];
    let scoped = indexes;
    if (cands.length > 0) {
      const parentPath = cands[cands.length - 1]!.path;
      scoped = indexes.filter((index) => underParent(pathOf(rows, index), parentPath));
    }
    if (scoped.length === 0) break;

    const activeIndex = findActiveIndexInLevel(scoped, getStart, scrollOffset);
    if (activeIndex == null) break;

    const path = pathOf(rows, activeIndex);
    if (!path) break;

    const est = estimateAt(estimateHeaderSize, level);
    const start = getStart(activeIndex);
    // 用小阈值，避免 start 浮点抖动导致吸顶条闪现/消失
    if (scrollOffset <= start + 0.5) break;

    cands.push({
      level,
      index: activeIndex,
      start,
      size: sizeOf(virtualizer, activeIndex, est, sizeCache),
      path,
    });
  }

  if (cands.length === 0) return [];

  // 同级顶替时多压 2px，避免测量误差留下发丝缝透出背景
  const SEAL_PX = 2;

  const pushAt = cands.map((cand, i) => {
    const indexes = headersByLevel.get(cand.level) ?? [];
    const next = indexes.find((index) => index > cand.index);
    if (next == null) return 0;
    if (i > 0 && !underParent(pathOf(rows, next), cands[i - 1]!.path)) return 0;

    let stackFromHere = 0;
    for (let j = i; j < cands.length; j += 1) stackFromHere += cands[j]!.size;

    let baseTop = 0;
    for (let j = 0; j < i; j += 1) baseTop += cands[j]!.size;

    const distance = getStart(next) - scrollOffset - baseTop;
    if (distance >= stackFromHere) return 0;
    // +SEAL_PX：当前头底部压住下一个头顶部，消除上滑透缝
    return distance - stackFromHere + SEAL_PX;
  });

  const layers: StickyLayer[] = [];
  let stacked = 0;
  for (let i = 0; i < cands.length; i += 1) {
    let push = 0;
    for (let j = 0; j <= i; j += 1) push = Math.min(push, pushAt[j]!);

    layers.push({
      index: cands[i]!.index,
      level: cands[i]!.level,
      translateY: Math.round(stacked + push),
      size: cands[i]!.size,
    });
    stacked += cands[i]!.size;
  }

  return layers;
}

/** stickyHeaders prop → 最大吸顶层数；null 表示关闭。 */
export function resolveStickyMaxLevel(
  stickyHeaders: boolean | number | undefined,
  hasSections: boolean,
): number | null {
  if (stickyHeaders === false) return null;
  if (typeof stickyHeaders === 'number') {
    if (stickyHeaders <= 0) return null;
    return stickyHeaders;
  }
  if (stickyHeaders === true || hasSections) return Number.POSITIVE_INFINITY;
  return null;
}
