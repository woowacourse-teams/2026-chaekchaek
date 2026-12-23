import { useCallback, useId, useState } from 'react';
import type { ChangeEvent } from 'react';

import {
  Button,
  ButtonStack,
  Checkbox,
  ConstrainedImgBox,
  Dialog,
  List,
  ScrollArea,
  Text,
} from '@chaekchaek/design-system';

import { useLoadData } from '@/services/core/useLoadData';
import { getLibraries } from '@/services/apis/libraries/repository';
import { postLibrariesLibraryId } from '@/services/apis/librariesLibraryId/repository';

import { useAuthContext } from '@/contexts/AuthContext/useAuthContext';

import type { RegisterBookToLibraryDialogProps } from './RegisterBookToLibraryDialog.types';
import { deleteLibrariesLibraryIdBooksBookId } from '@/services/apis/librariesLibraryIdBooksBookId/repository';

type LibraryId = number;

export const RegisterBookToLibraryDialog = ({
  book,
  onBookRegistered,
  onClose,
}: RegisterBookToLibraryDialogProps) => {
  const { user } = useAuthContext();
  const inputId = useId();

  const getLibrariesLoadData = useCallback(async () => {
    if (!user?.memberId) return;
    return await getLibraries({ memberId: user?.memberId });
  }, [user?.memberId]);

  const {
    status: { data: librariesData, status },
    refetch,
  } = useLoadData({ queryFn: getLibrariesLoadData });

  const [draft, setDraft] = useState<Record<LibraryId, boolean>>({});
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const libraries = librariesData?.libraries ?? [];
  const existing = libraries.filter((library) =>
    library.items.some((item) => item.isbn13 === book.isbn),
  );
  const initial = existing.map((library) => library.libraryId);
  // 재조회 중 새로 담긴 책장은 사용자가 직접 해제한 경우에만 삭제한다.
  const selection = libraries
    .filter(({ libraryId }) => draft[libraryId] ?? initial.includes(libraryId))
    .map(({ libraryId }) => libraryId);
  const added = libraries.filter(
    ({ libraryId, items, maxSize }) =>
      !initial.includes(libraryId) && selection.includes(libraryId) && !(items.length >= maxSize),
  );
  const removed = existing.filter(({ libraryId }) => !selection.includes(libraryId));
  const changed = added.length > 0 || removed.length > 0;
  const unavailable = Object.entries(draft).some(
    ([id, checked]) =>
      checked &&
      !initial.includes(Number(id)) &&
      !added.some(({ libraryId }) => libraryId === Number(id)),
  );
  const disabled = !librariesData || !changed || saving || unavailable;

  const handleChangeSelection = (event: ChangeEvent<HTMLInputElement>) => {
    const id = Number(event.target.value);
    setDraft({ ...draft, [id]: event.target.checked });
  };

  const handleSubmit = async () => {
    if (disabled) return;
    setSaving(true);
    setFailed(false);
    try {
      // 이동할 책장에 추가하지 못했다면 기존 책장에서 먼저 빼지 않는다.
      const additions = await Promise.allSettled(
        added.map(({ libraryId }) => postLibrariesLibraryId({ libraryId, isbn13: book.isbn })),
      );
      const canRemove = additions.every((result) => result.status === 'fulfilled');
      const removals = canRemove
        ? await Promise.allSettled(
            removed.map(async ({ libraryId, items }) => {
              const bookId = items.find((item) => item.isbn13 === book.isbn)?.bookId ?? book.bookId;
              if (!bookId) throw new Error('책 번호를 확인할 수 없어요.');
              await deleteLibrariesLibraryIdBooksBookId({ libraryId, bookId });
            }),
          )
        : [];

      const addedAny = additions.some((result) => result.status === 'fulfilled');
      const removedAny = removals.some((result) => result.status === 'fulfilled');
      const complete = canRemove && removals.every((result) => result.status === 'fulfilled');
      if (!complete) {
        setFailed(true);
        await refetch();
      }
      if (addedAny || removedAny) {
        await onBookRegistered?.({ added: addedAny, removed: removedAny });
      }
      if (complete) onClose();
    } finally {
      setSaving(false);
    }
  };

  const infoMessage = '책장이 가득 찼어요.';

  return (
    <Dialog
      dialogKey={`select-shelf:${book.isbn}`}
      onClose={onClose}
      dismissible={saving}
      aria-label="책장 선택하기"
    >
      <Dialog.Container>
        <Dialog.Header
          subTitle={
            initial.length
              ? '이 책이 담긴 책장이 선택되어 있어요.'
              : '책을 담을 책장을 선택해 주세요.'
          }
        >
          책장 선택하기
        </Dialog.Header>
        <Dialog.Body>
          {status === 'loading' && <p role="status">책장을 불러오고 있어요.</p>}
          {status === 'error' ? (
            <Button onClick={() => void refetch()}>책장 다시 불러오기</Button>
          ) : (
            failed &&
            librariesData &&
            (unavailable ? (
              <div role="alert">
                담을 수 없는 책장이 있어요. 현재 책장 목록에서 다시 선택해 주세요.
                <Button
                  onClick={() => {
                    setDraft({});
                    setFailed(false);
                  }}
                >
                  책장 다시 선택하기
                </Button>
              </div>
            ) : (
              <p role="alert">일부 요청을 완료하지 못했어요. 책장 선택을 확인해 주세요.</p>
            ))
          )}
          <List>
            {librariesData?.libraries.map((library) => {
              const wasIncluded = initial.includes(library.libraryId);

              const isLimitReached = library.items.length >= library.maxSize;

              const isCheckDisabled = !wasIncluded && isLimitReached;
              const isIncluded = !isCheckDisabled && selection.includes(library.libraryId);

              return (
                <List.Item key={library.libraryId}>
                  <List.Item.Leading>
                    <ScrollArea height="auto" width="80px">
                      {library.items.map((item) => {
                        return (
                          <ConstrainedImgBox
                            key={item.bookId}
                            img={item.spineImageUrl ?? item.coverImageUrl}
                            height="40px"
                          />
                        );
                      })}
                    </ScrollArea>
                  </List.Item.Leading>
                  <List.Item.Content
                    title={
                      <label htmlFor={`${inputId}-${library.libraryId}`}>{library.name}</label>
                    }
                    content={
                      isLimitReached ? (
                        <Text size="x-small">{infoMessage}</Text>
                      ) : (
                        `${library.items.length}권`
                      )
                    }
                  />
                  <List.Item.Trailing>
                    <Checkbox
                      size="large"
                      id={`${inputId}-${library.libraryId}`}
                      aria-label={library.name}
                      disabled={isCheckDisabled || saving}
                      checked={isIncluded}
                      value={library.libraryId}
                      onChange={handleChangeSelection}
                    />
                  </List.Item.Trailing>
                </List.Item>
              );
            })}
          </List>
        </Dialog.Body>
        <Dialog.Footer>
          <ButtonStack>
            <Button block variant="ghost" disabled={saving} onClick={onClose}>
              닫기
            </Button>
            <Button block variant="primary" disabled={disabled} onClick={handleSubmit}>
              {saving ? '저장 중' : initial.length ? '변경사항 저장' : '이 책장에 담기'}
            </Button>
          </ButtonStack>
        </Dialog.Footer>
      </Dialog.Container>
    </Dialog>
  );
};
