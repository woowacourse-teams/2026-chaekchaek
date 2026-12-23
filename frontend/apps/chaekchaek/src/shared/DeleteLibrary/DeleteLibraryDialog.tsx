import { Button, ButtonStack, Dialog } from '@chaekchaek/design-system';

import type { DeleteLibraryDialogProps } from './DeleteLibraryDialog.types';

import { deleteLibrariesLibraryId } from '@/services/apis/librariesLibraryId/repository';
import { useExecute } from '@/services/core/useExecute';
import { track } from '@/analytics/track';

export const DeleteLibraryDialog = ({
  libraryId,
  libraryName,
  onLibraryDeleted,
  onClose,
}: DeleteLibraryDialogProps) => {
  const { status, mutate } = useExecute({
    executeFn: deleteLibrariesLibraryId,
    onSuccess: async () => {
      track('library_delete');
      await onLibraryDeleted();
      onClose();
    },
  });
  const deleting = status.status === 'loading' || status.status === 'success';

  return (
    <Dialog
      onClose={onClose}
      dismissible={deleting}
      aria-label="책장 삭제"
      dialogKey={`delete-shelf:${libraryId}`}
    >
      <Dialog.Container>
        <Dialog.Header subTitle={`‘${libraryName}’ 책장을 삭제합니다.`}>
          책장을 삭제할까요?
        </Dialog.Header>
        <Dialog.Body>
          다른 책장에 남아 있지 않은 책은 읽기 상태와 읽은 페이지가 초기화돼요. 별점은 유지돼요.
          {status.status === 'error' && (
            <p role="alert">책장을 삭제하지 못했어요. 다시 시도해 주세요.</p>
          )}
        </Dialog.Body>
        <Dialog.Footer>
          <ButtonStack>
            <Button block variant="ghost" disabled={deleting} onClick={onClose}>
              취소
            </Button>
            <Button
              block
              variant="primary"
              disabled={deleting}
              onClick={() => void mutate({ libraryId })}
            >
              {deleting ? '삭제 중' : '책장 삭제'}
            </Button>
          </ButtonStack>
        </Dialog.Footer>
      </Dialog.Container>
    </Dialog>
  );
};
