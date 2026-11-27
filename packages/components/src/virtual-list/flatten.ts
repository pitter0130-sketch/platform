import type { FlatRow, VirtualListGroup, VirtualListSection } from './types';

/** 一级 groups → sections，保持旧 API。 */
export function groupsToSections<T>(groups: VirtualListGroup<T>[]): VirtualListSection<T>[] {
  return groups.map((group) => ({
    key: group.key,
    title: group.title,
    items: group.items,
  }));
}

/** 递归压平 sections；header.level 即嵌套深度。 */
export function flattenSections<T>(
  sections: VirtualListSection<T>[],
  itemKey: (item: T, index: number) => string | number,
): FlatRow<T>[] {
  const rows: FlatRow<T>[] = [];
  let globalIndex = 0;

  const walk = (list: VirtualListSection<T>[], level: number, parentPath: string[]) => {
    list.forEach((section) => {
      const path = [...parentPath, section.key];
      rows.push({
        kind: 'header',
        key: `h:${path.join('/')}`,
        level,
        section,
        path,
      });

      const children = section.children;
      if (children && children.length > 0) {
        walk(children, level + 1, path);
      }

      const items = section.items;
      if (items && items.length > 0) {
        items.forEach((item) => {
          rows.push({
            kind: 'item',
            key: itemKey(item, globalIndex),
            index: globalIndex,
            item,
            path,
            level: level + 1,
          });
          globalIndex += 1;
        });
      }
    });
  };

  walk(sections, 0, []);
  return rows;
}

/** 扁平 data 或 sections/groups → 虚拟行。优先级 sections > groups > data。 */
export function flattenRows<T>(
  data: T[] | undefined,
  sections: VirtualListSection<T>[] | undefined,
  groups: VirtualListGroup<T>[] | undefined,
  itemKey: (item: T, index: number) => string | number,
): FlatRow<T>[] {
  if (sections && sections.length > 0) {
    return flattenSections(sections, itemKey);
  }
  if (groups && groups.length > 0) {
    return flattenSections(groupsToSections(groups), itemKey);
  }
  const list = data ?? [];
  return list.map((item, index) => ({
    kind: 'item' as const,
    key: itemKey(item, index),
    index,
    item,
  }));
}

/** 每个 level 下，所有 header 行下标（升序）。 */
export function collectHeadersByLevel<T>(rows: FlatRow<T>[]): Map<number, number[]> {
  const map = new Map<number, number[]>();
  rows.forEach((row, index) => {
    if (row.kind !== 'header') return;
    const list = map.get(row.level);
    if (list) list.push(index);
    else map.set(row.level, [index]);
  });
  return map;
}

/** 所有 header 下标（任意 level），供 rangeExtractor 保活。 */
export function collectAllHeaderIndexes<T>(rows: FlatRow<T>[]): number[] {
  const indexes: number[] = [];
  rows.forEach((row, index) => {
    if (row.kind === 'header') indexes.push(index);
  });
  return indexes;
}

/** 在某一 level 的 header 列表里，找 scroll 位置应对应的那个。 */
export function findActiveIndexInLevel(
  indexes: number[],
  getStart: (index: number) => number,
  scrollOffset: number,
): number | null {
  let active: number | null = null;
  for (const index of indexes) {
    if (getStart(index) <= scrollOffset + 0.5) active = index;
    else break;
  }
  return active;
}
