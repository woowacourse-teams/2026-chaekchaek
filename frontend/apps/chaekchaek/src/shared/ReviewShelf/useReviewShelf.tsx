import { useDialogForward } from '@/hooks/useDialogForward';
import { useCallback, useState } from 'react';

import { useAuthContext } from '@/contexts/AuthContext/useAuthContext';
import { useMobile } from '@/hooks/useMobile';
import { LoginDialog } from '@/pages/LoginPage/dialog/LoginDialog';
import { getLibraries } from '@/services/apis/libraries/repository';
import { useLoadData } from '@/services/core/useLoadData';
import { RegisterBookToLibraryDialog } from '@/shared/RegisterBookToLibrary';

import styles from './ReviewShelf.module.css';

// 감상마다 조회하지 않고 화면당 한 번만 내 책장 목록을 읽는다.
export function useReviewShelf() {
  const mobile = useMobile();
  const { user, isAuthenticated, isCheckingAuth } = useAuthContext();
  const memberId = mobile && isAuthenticated ? user?.memberId : undefined;
  const [selected, setSelected] = useState<string>();
  useDialogForward('select-shelf', (isbn) => {
    if (isbn && isAuthenticated) setSelected(isbn);
  });
  const close = () => setSelected(undefined);
  const queryFn = useCallback(async () => {
    if (!memberId) return null;
    const result = await getLibraries({ memberId });
    const books = new Set(
      result.libraries.flatMap(({ items }) => items.map(({ isbn13 }) => isbn13)),
    );
    return { memberId, books };
  }, [memberId]);
  const {
    status: { data },
    refetch,
  } = useLoadData({ queryFn });
  const books = data && data.memberId === memberId ? data.books : undefined;

  function button(isbn: string) {
    if (!mobile || !isbn || isCheckingAuth) return null;
    const included = books?.has(isbn);
    return (
      <button
        type="button"
        className={styles.action}
        aria-haspopup="dialog"
        data-included={included}
        onClick={() => setSelected(isbn)}
      >
        <span aria-hidden="true">{included ? '✓' : '+'}</span>
        {included ? '담았어요' : memberId && !books ? '책장 선택' : '책 담기'}
      </button>
    );
  }

  const dialog =
    selected &&
    (isAuthenticated ? (
      <RegisterBookToLibraryDialog
        book={{ isbn: selected }}
        onBookRegistered={async () => {
          await refetch();
        }}
        onClose={close}
      />
    ) : (
      <LoginDialog onClose={close} />
    ));

  return { button, dialog };
}
