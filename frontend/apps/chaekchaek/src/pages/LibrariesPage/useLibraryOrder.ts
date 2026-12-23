import { useState, type ComponentProps } from 'react';
import type { DragDropProvider } from '@dnd-kit/react';
import { isSortable } from '@dnd-kit/react/sortable';

import { track } from '@/analytics/track';

export type DragEndEvent = Parameters<
  NonNullable<ComponentProps<typeof DragDropProvider>['onDragEnd']>
>[0];

export const moveOnDrop = <T>(items: T[], event: DragEndEvent) => {
  const { source } = event.operation;
  if (event.canceled || !source || !isSortable(source)) return;

  const { initialIndex, index } = source;
  if (initialIndex === index || index < 0 || index >= items.length || initialIndex < 0) return;

  const next = [...items];
  const [moved] = next.splice(initialIndex, 1);
  if (moved === undefined) return;
  next.splice(index, 0, moved);
  return next;
};

export const useLibraryOrder = <T>(items: T[] | undefined, refetch: () => Promise<unknown>) => {
  // 새로 조회한 목록에는 이전 드래그 결과를 적용하지 않는다.
  const [order, setOrder] = useState<{ source: T[]; next: T[] }>();
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const saveOrder = async (
    next: T[],
    request: () => Promise<unknown>,
    eventName: 'library_reorder' | 'library_reorder_book',
  ) => {
    if (!items || saving) return;
    setSaving(true);
    setFailed(false);
    setOrder({ source: items, next });
    try {
      await request();
      track(eventName);
    } catch {
      setOrder(undefined);
      setFailed(true);
      await refetch();
    } finally {
      setSaving(false);
    }
  };

  return {
    ordered: order && order.source === items ? order.next : (items ?? []),
    saveOrder,
    saving,
    failed,
  };
};
