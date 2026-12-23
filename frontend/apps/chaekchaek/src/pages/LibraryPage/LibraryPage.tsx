import { useCallback, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';

import { DragDropProvider } from '@dnd-kit/react';
import {
  moveOnDrop,
  useLibraryOrder,
  type DragEndEvent,
} from '@/pages/LibrariesPage/useLibraryOrder';

import {
  Button,
  ConstrainedImgBox,
  ContentArea,
  Divider,
  Icon,
  IconButton,
  ImageGradientBackground,
  ImgBox,
  List,
  Notice,
  ResponsiveText,
  Showcase,
  Surface,
  Text,
  Title,
} from '@chaekchaek/design-system';

import { Layout } from '@/frames';
import { Header } from '@/frames';
import { Main } from '@/frames';
import { Container } from '@/frames/Container';

import { useDialogForward } from '@/hooks/useDialogForward';
import styles from './LibraryPage.module.css';
import { useAuthContext } from '@/contexts/AuthContext/useAuthContext';

import { getLibrariesLibraryId } from '@/services/apis/librariesLibraryId/repository';
import { useLoadData } from '@/services/core/useLoadData';
import { useExecute } from '@/services/core/useExecute';
import { patchMembersMeAnonymity } from '@/services/apis/membersMeAnonymity/repository';
import { deleteLibrariesLibraryIdBooksBookId } from '@/services/apis/librariesLibraryIdBooksBookId/repository';
import { patchLibrariesLibraryIdBooksOrder } from '@/services/apis/librariesLibraryIdBooksOrder/repository';

import { ManageLibraryDialog } from '@/shared/ManageLibrary';
import type { ManageLibraryDialogType } from '@/shared/ManageLibrary';

import { ShareLibraryImageDialog } from '@/shared/ShareLibraryImage';
import { RenameLibraryDialog } from '@/shared/RenameLibrary';
import { DeleteLibraryDialog } from '@/shared/DeleteLibrary';

import { ROUTES } from '@/constants/routes';

import { track } from '@/analytics/track';

import { AddBooksToLibraryDialog } from './dialog/AddBooksToLibraryDialog';
import { UpdateNicknameDialog } from './dialog/UpdateNicknameDialog';

export type LibraryPageDialogType =
  | ManageLibraryDialogType
  | 'ManageLibraryDialog'
  | 'AddBooksToLibraryDialog'
  | 'UpdateNicknameDialog';

const booksHeight = [
  ...[286, 304, 318, 312, 296, 282, 288, 306, 320, 298], // 10
  ...[286, 304, 318, 312, 296, 282, 288, 306, 320, 298], // 10
  ...[286, 304, 318, 312, 296, 282, 288, 306, 320, 298], // 10
];
const canDeleteLibrary = ({ isDefault }: { isDefault: boolean }): boolean => {
  return !isDefault;
};

import { Sortable } from './components/Sortable/Sortable';

export const LibraryPage = () => {
  const { user, updateAccount } = useAuthContext();

  const { libraryId } = useParams<{ libraryId: string }>();

  const getLibrariesLibraryIdLoadData = useCallback(async () => {
    return await getLibrariesLibraryId({
      libraryId: Number(libraryId),
    });
  }, [libraryId]);

  const {
    status: { data: libraryItemsData, status: loadStatus },
    refetch: refetchGetLibrary,
  } = useLoadData({
    queryFn: getLibrariesLibraryIdLoadData,
  });

  const {
    ordered: books,
    saveOrder,
    saving,
    failed,
  } = useLibraryOrder(libraryItemsData?.items, refetchGetLibrary);

  const { status: anonymityStatus, mutate: updateAnonymity } = useExecute({
    executeFn: patchMembersMeAnonymity,
  });

  const handleToggleAnonymous = async () => {
    if (!user) return;

    if (user.displayAnonymous) {
      if (!user.nickname) return handleOpenDialog('UpdateNicknameDialog');

      const userWithAnonymityDisabled = await updateAnonymity({ displayAnonymous: false });
      if (!userWithAnonymityDisabled) return;

      updateAccount({
        ...user,
        ...userWithAnonymityDisabled,
      });

      return;
    }

    const updatedUser = await updateAnonymity({ displayAnonymous: true });
    if (!updatedUser) return;

    updateAccount({
      ...user,
      ...updatedUser,
    });
  };

  const location = useLocation();
  const state = location.state as { startEditing: boolean };

  const handleClickManageLibrary = () => {
    handleOpenDialog('ManageLibraryDialog');
    track('library_management_open');
  };

  const handleCLickShareImage = () => {
    handleOpenDialog('ShareLibraryImageDialog');
    track('library_save_image_open');
  };

  const handleClickAddBook = () => {
    handleOpenDialog('AddBooksToLibraryDialog');
    track('library_add_open', {
      source: 'library',
    });
  };

  const [isEditing, setIsEditing] = useState(state?.startEditing || false);
  const handleClickStartEdit = () => {
    setIsEditing(true);
    track('library_start_edit');
  };
  const handleClickEndEdit = () => {
    setIsEditing(false);
    track('library_end_edit');
  };

  const { status: deleteStatus, mutate: deleteBookMutate } = useExecute({
    executeFn: deleteLibrariesLibraryIdBooksBookId,
    onSuccess: () => {
      track('library_remove');
      void refetchGetLibrary();
    },
  });
  const busy = saving || deleteStatus.status === 'loading';

  const navigate = useNavigate();
  const handleGoToLibraries = async () => {
    navigate(ROUTES.LIBRARIES, { replace: true });
  };

  const handleDragEnd = (event: DragEndEvent) => {
    if (busy) return;
    const next = moveOnDrop(books, event);
    if (!next) return;
    void saveOrder(
      next,
      () =>
        patchLibrariesLibraryIdBooksOrder({
          libraryId: Number(libraryId),
          bookIds: next.map(({ bookId }) => bookId),
        }),
      'library_reorder_book',
    );
  };

  const [dialog, setDialog] = useState<LibraryPageDialogType | null>(null);
  useDialogForward('add-books', (id) => {
    if (id === libraryId && !busy) setDialog('AddBooksToLibraryDialog');
  });
  const handleOpenDialog = (dialog: LibraryPageDialogType) => {
    setDialog(dialog);
  };
  const handleCloseDialog = () => {
    setDialog(null);
  };

  const renderDialog = (dialog: LibraryPageDialogType | null) => {
    switch (dialog) {
      case 'AddBooksToLibraryDialog':
        return (
          <AddBooksToLibraryDialog
            libraryId={Number(libraryId)}
            onBookAdded={async () => {
              await refetchGetLibrary();
            }}
            onClose={handleCloseDialog}
          />
        );
      case 'ManageLibraryDialog':
        return (
          libraryItemsData && (
            <ManageLibraryDialog
              canDeleteLibrary={canDeleteLibrary(libraryItemsData)}
              libraryName={libraryItemsData.name}
              onStartEdit={handleClickStartEdit}
              onOpenDialog={handleOpenDialog}
              onClose={handleCloseDialog}
            />
          )
        );
      case 'ShareLibraryImageDialog':
        return (
          libraryItemsData && (
            <ShareLibraryImageDialog
              libraryName={libraryItemsData.name}
              imgs={books.map((item) => {
                return {
                  title: item.title,
                  spine: item.spineImageUrl,
                  cover: item.coverImageUrl,
                };
              })}

              onClose={handleCloseDialog}
            />
          )
        );

      case 'RenameLibraryDialog':
        return (
          libraryItemsData && (
            <RenameLibraryDialog
              libraryId={Number(libraryId)}
              name={libraryItemsData?.name}
              onLibraryRenamed={async () => {
                await refetchGetLibrary();
              }}
              onClose={handleCloseDialog}
            />
          )
        );
      case 'DeleteLibraryDialog':
        return (
          libraryItemsData && (
            <DeleteLibraryDialog
              libraryId={Number(libraryId)}
              libraryName={libraryItemsData.name}
              onLibraryDeleted={handleGoToLibraries}
              onClose={handleCloseDialog}
            />
          )
        );
      case 'UpdateNicknameDialog':
        return <UpdateNicknameDialog onClose={handleCloseDialog} />;

      default:
        return null;
    }
  };

  const dialogElement = renderDialog(dialog);
  if (!libraryItemsData) {
    return (
      <Layout>
        <Header />
        <Main>
          <Container>
            {loadStatus === 'error' ? (
              <div role="alert">
                책장을 불러오지 못했어요.
                <Button onClick={() => void refetchGetLibrary()}>다시 불러오기</Button>
                <Link to={ROUTES.LIBRARIES}>내 서재로 돌아가기</Link>
              </div>
            ) : (
              <p role="status">책장을 불러오고 있어요.</p>
            )}
          </Container>
        </Main>
        {dialogElement}
      </Layout>
    );
  }

  return (
    <Layout>
      <Header />
      <Main>
        <Container>
          <ContentArea spacing="large">
            <Title
              level="main"
              sx={{ mb: 14 }}
              description={
                libraryItemsData && `${libraryItemsData.name} 책장 ${libraryItemsData.totalCount}권`
              }
              trailing={
                <>
                  {user !== null && (
                    <>
                      {user?.displayAnonymous && (
                        <Button
                          leading={<Icon.CheckboxOnIcon color="secondary" />}
                          variant="ghost"
                          size="small"
                          disabled={anonymityStatus.status === 'loading'}
                          onClick={handleToggleAnonymous}
                        >
                          익명으로 감상 공개
                        </Button>
                      )}
                      {!user?.displayAnonymous && (
                        <Button
                          leading={<Icon.CheckboxOffIcon color="secondary" />}
                          variant="ghost"
                          size="small"
                          disabled={anonymityStatus.status === 'loading'}
                          onClick={handleToggleAnonymous}
                        >
                          익명으로 감상 공개
                        </Button>
                      )}
                    </>
                  )}

                  <IconButton
                    disabled={busy}
                    aria-label="책장 더보기"
                    variant="secondary"
                    onClick={handleClickManageLibrary}
                  >
                    <Icon.EllipsisIcon />
                  </IconButton>
                </>
              }
            >
              {libraryItemsData?.name}
            </Title>
            {failed && <p role="alert">책 순서를 저장하지 못했어요. 순서를 다시 확인해 주세요.</p>}
            {books.length > 0 && (
              <Showcase role="region" aria-label="책등">
                <DragDropProvider onDragEnd={handleDragEnd}>
                  {books.map((item, index) => {
                    return (
                      <Sortable
                        key={item.bookId}
                        id={item.bookId}
                        index={index}
                        disabled={busy}
                        aria-label={`${item.title} 순서 변경`}
                      >
                        <ConstrainedImgBox
                          {...(!!item.spineImageUrl && {
                            img: item.spineImageUrl,
                          })}
                          fallback={
                            <ImageGradientBackground
                              img={item.coverImageUrl}
                              width="40px"
                              height={`${booksHeight[index % booksHeight.length]}px`}
                            >
                              <ResponsiveText sx={{ mt: 4 }} direction="vertical">
                                {item.title}
                              </ResponsiveText>
                            </ImageGradientBackground>
                          }
                          maxWidth="40px"
                          height={`${booksHeight[index % booksHeight.length]}px`}
                        />
                      </Sortable>
                    );
                  })}
                </DragDropProvider>
              </Showcase>
            )}

            {!books.length && (
              <Surface
                sx={{ mt: 14 }}
                variant="dashed"
                verticalAlign="center"
                style={{ height: '320px' }}
              >
                <Text color="muted">어떤 책으로 채워볼까?</Text>
              </Surface>
            )}

            <Title sx={{ mt: 8 }} level="detail">
              <Button variant="primary" sx={{ mr: 4 }} disabled={busy} onClick={handleClickAddBook}>
                <Icon.PlusIcon color="inverse" />책 담기
              </Button>
              <IconButton
                variant="ghost"
                size="large"
                sx={{ mr: 2 }}
                aria-label="책장 이미지 저장"
                disabled={busy}
                onClick={handleCLickShareImage}
              >
                <Icon.DownloadIcon size="large" />
              </IconButton>
            </Title>

            <Title
              sx={{ mt: 8 }}
              level="detail"
              trailing={
                <>
                  {!isEditing ? (
                    <Button variant="default" onClick={handleClickStartEdit}>
                      편집
                    </Button>
                  ) : (
                    <Button variant="default" onClick={handleClickEndEdit}>
                      완료
                    </Button>
                  )}
                </>
              }
            >
              이 책장에 담긴 책
            </Title>

            <Divider sx={{ mt: 4 }} />

            {!books.length && <Notice height={500}>이 책장에 등록된 책이 없습니다.</Notice>}

            {isEditing && deleteStatus.status === 'error' && (
              <p role="alert">책을 빼지 못했어요. 다시 시도해 주세요.</p>
            )}
            <DragDropProvider onDragEnd={handleDragEnd}>
              <List columns={2}>
                {books.map((item, index) => {
                  return (
                    <Sortable
                      key={item.bookId}
                      id={item.bookId}
                      index={index}
                      disabled={busy || isEditing}
                    >
                      <List.Item>
                        <List.Item.Leading>
                          <Link to={`/books/${item.isbn13}`}>
                            <ImgBox img={item.coverImageUrl} size="small" />
                          </Link>
                        </List.Item.Leading>
                        <List.Item.Content
                          title={<>{item.title}</>}
                          content={item.authors?.join(', ')}
                        />

                        <List.Item.Trailing>
                          {isEditing ? (
                            <IconButton
                              disabled={busy}
                              aria-label="빼기"
                              onClick={() => {
                                void deleteBookMutate({
                                  libraryId: Number(libraryId),
                                  bookId: item.bookId,
                                });
                              }}
                            >
                              <Icon.CloseIcon color="error" />
                            </IconButton>
                          ) : (
                            <Sortable.Handle
                              as={IconButton}
                              edge="start"
                              className={styles.handle}
                              aria-label={`${item.title} 순서 변경`}
                              disabled={busy}
                            >
                              <Icon.DragHandleIcon />
                            </Sortable.Handle>
                          )}
                        </List.Item.Trailing>
                      </List.Item>
                    </Sortable>
                  );
                })}
              </List>
            </DragDropProvider>
          </ContentArea>
        </Container>
      </Main>

      {dialogElement}
    </Layout>
  );
};
