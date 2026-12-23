import { useCallback, useState } from 'react';
import { Button, Dialog, Tabs } from '@chaekchaek/design-system';

import { useAuthContext } from '@/contexts/AuthContext/useAuthContext';
import { getLibraries } from '@/services/apis/libraries/repository';
import { postLibrariesLibraryId } from '@/services/apis/librariesLibraryId/repository';
import { useLoadData } from '@/services/core/useLoadData';
import { track } from '@/analytics/track';

import { MyLibraryPanel } from './components/MyLibraryPanel';
import { SearchPanel } from './components/SearchPanel';

import type { AddBooksToLibraryDialogProps } from './AddBooksToLibraryDialog.types';

export const AddBooksToLibraryDialog = ({
  libraryId,
  onBookAdded,
  onClose,
}: AddBooksToLibraryDialogProps) => {
  const { user } = useAuthContext();
  const loadLibraries = useCallback(async () => {
    if (!user?.memberId) return;
    return getLibraries({ memberId: user.memberId });
  }, [user?.memberId]);
  const { status, refetch } = useLoadData({ queryFn: loadLibraries });
  const libraries = status.data?.libraries ?? [];
  const current = libraries.find((library) => library.libraryId === libraryId);

  const [active, setActive] = useState('my-library');
  const [selection, setSelection] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const registered = new Set(current?.items.map((item) => item.isbn13));
  const selected = selection.filter((isbn) => !registered.has(isbn));
  const count = (current?.items.length ?? 0) + selected.length;
  const full = !!current && count >= current.maxSize;
  const disabled = saving || !current || !selected.length || count > current.maxSize;

  const toggle = (isbn: string) => {
    setSelection(
      selected.includes(isbn) ? selected.filter((id) => id !== isbn) : [...selected, isbn],
    );
    setFailed(false);
  };

  const addBookToLibrary = async () => {
    if (disabled) return;
    setSaving(true);
    setFailed(false);
    try {
      const results = await Promise.allSettled(
        selected.map((isbn13) => postLibrariesLibraryId({ libraryId, isbn13 })),
      );
      const rejected = selected.filter((_, index) => results[index]?.status === 'rejected');
      // 응답만 유실됐을 수 있으므로 다시 조회한 책장에 없는 책만 재시도한다.
      const refreshed = rejected.length ? await refetch() : undefined;
      const saved = refreshed?.libraries.find((library) => library.libraryId === libraryId);
      const remaining = rejected.filter(
        (isbn) => !saved?.items.some((book) => book.isbn13 === isbn),
      );
      if (remaining.length < selected.length) {
        track('library_add', { source: 'library' });
        await onBookAdded();
      }
      if (remaining.length) {
        setSelection(remaining);
        setFailed(true);
      } else {
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  const options = { registered, selected, full, toggle, saving: saving || !current };
  const otherBooks = libraries
    .filter((library) => library.libraryId !== libraryId)
    .flatMap((library) => library.items);

  return (
    <Dialog
      onClose={onClose}
      aria-label="책장에 책 담기"
      dialogKey={`add-books:${libraryId}`}
      dismissible={saving}
    >
      <Dialog.Container>
        <Dialog.Header>책장에 책 담기</Dialog.Header>
        <Dialog.Body>
          {status.status === 'error' || (status.status === 'success' && !current) ? (
            <div role="alert">
              책장을 불러오지 못했어요.
              <Button onClick={() => void refetch()}>다시 불러오기</Button>
            </div>
          ) : (
            !current && <p role="status">책장을 불러오고 있어요.</p>
          )}
          <div hidden={!current}>
            <Tabs
              style={{ height: 'auto' }}
              distribution="equal"
              active={active}
              items={[
                {
                  text: '내 서재에서',
                  value: 'my-library',
                  panel: <MyLibraryPanel {...options} books={otherBooks} />,
                },
                {
                  text: '책 검색',
                  value: 'search',
                  panel: <SearchPanel {...options} />,
                },
              ]}
              onChange={(value) => {
                if (saving || value === active) return;
                setActive(String(value));
                setSelection([]);
                setFailed(false);
              }}
            />
          </div>
        </Dialog.Body>
        <Dialog.Footer>
          {current && failed && (
            <p role="alert">담지 못한 책이 있어요. 선택한 책을 확인하고 다시 시도해 주세요.</p>
          )}
          {current && current.maxSize !== undefined && (
            <span role="status">
              {count > current.maxSize
                ? `선택한 책을 ${count - current.maxSize}권 이상 줄여 주세요.`
                : full
                  ? '책장이 가득 찼어요.'
                  : `${current.maxSize - count}권 더 담을 수 있어요`}{' '}
              ({count}/{current.maxSize})
            </span>
          )}
          <Button block variant="primary" disabled={disabled} onClick={addBookToLibrary}>
            {saving ? '담는 중' : '담기'}
          </Button>
        </Dialog.Footer>
      </Dialog.Container>
    </Dialog>
  );
};
