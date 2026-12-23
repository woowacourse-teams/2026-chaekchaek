import { useDialogForward } from '@/hooks/useDialogForward';
import { useCallback, useState } from 'react';
import { generatePath, Link, useNavigate } from 'react-router-dom';

import { DragDropProvider } from '@dnd-kit/react';
import {
  moveOnDrop,
  useLibraryOrder,
  type DragEndEvent,
} from '@/pages/LibrariesPage/useLibraryOrder';

import styles from './LibrariesPage.module.css';

import {
  Button,
  ConstrainedImgBox,
  ContentArea,
  Icon,
  IconButton,
  ImageGradientBackground,
  Partition,
  ResponsiveText,
  Showcase,
  Text,
  Title,
} from '@chaekchaek/design-system';

import { Layout } from '@/frames';
import { Header } from '@/frames';
import { Main } from '@/frames';
import { Container } from '@/frames/Container';

import { useAuthContext } from '@/contexts/AuthContext/useAuthContext';
import { useMobile } from '@/hooks/useMobile';

import { getLibraries } from '@/services/apis/libraries/repository';
import { useLoadData } from '@/services/core/useLoadData';
import { patchLibrariesOrder } from '@/services/apis/librariesOrder/repository';
import { patchLibrariesLibraryIdBooksOrder } from '@/services/apis/librariesLibraryIdBooksOrder/repository';
import { patchMembersMeAnonymity } from '@/services/apis/membersMeAnonymity/repository';
import { useExecute } from '@/services/core/useExecute';

import { ManageLibraryDialog } from '@/shared/ManageLibrary';
import type { ManageLibraryDialogType } from '@/shared/ManageLibrary';

import { ROUTES } from '@/constants/routes';

import { track } from '@/analytics/track';

import { RegisterLibraryDialog } from './dialog/RegisterLibraryDialog';
import { UpdateNicknameDialog } from './dialog/UpdateNicknameDialog';
import { RenameLibraryDialog } from '@/shared/RenameLibrary';
import { DeleteLibraryDialog } from '@/shared/DeleteLibrary';
import { ShareLibraryImageDialog } from '@/shared/ShareLibraryImage';

const canDeleteLibrary = ({ isDefault }: { isDefault: boolean }): boolean => {
  return !isDefault;
};

type LibrariesPageDialogType =
  | ManageLibraryDialogType
  | 'RegisterLibraryDialog'
  | 'ManageLibraryDialog'
  | 'UpdateNicknameDialog';

import { Sortable } from './components/Sortable/Sortable';

export const LibrariesPage = () => {
  const mobile = useMobile();
  const spineHeight = mobile ? '210px' : '170px';
  const spineWidth = mobile ? '25px' : '20px';
  const { user, updateAccount } = useAuthContext();
  const getLibrariesLoadData = useCallback(async () => {
    if (!user?.memberId) return;
    return await getLibraries({ memberId: user?.memberId });
  }, [user?.memberId]);

  const {
    status: { data: librariesData, status: loadStatus },
    refetch: refetchGetLibraries,
  } = useLoadData({
    queryFn: getLibrariesLoadData,
  });

  const handleGoToLibrary = () => {
    track('navigate', {
      destination: 'library',
      source: 'libraries',
    });
  };

  const [selectedLibrary, setSelectedLibrary] = useState<{
    libraryName: string;
    libraryId: number;
    isDefault: boolean;
  } | null>(null);

  const handleClickManageLibrary = ({
    libraryId,
    libraryName,
    isDefault,
  }: {
    libraryId: number;
    libraryName: string;
    isDefault: boolean;
  }) => {
    setSelectedLibrary({
      libraryId,
      libraryName,
      isDefault,
    });
    handleOpenDialog('ManageLibraryDialog');

    track('library_management_open');
  };

  const handleClickRegisterLibrary = () => {
    handleOpenDialog('RegisterLibraryDialog');
    track('library_register_open');
  };

  const navigate = useNavigate();
  const handleClickToGoLibrary = (libraryId: number) => {
    navigate(generatePath(ROUTES.LIBRARY, { libraryId: String(libraryId) }), {
      state: {
        startEditing: true,
      },
    });
  };

  const {
    ordered: libraries,
    saveOrder,
    saving,
    failed,
  } = useLibraryOrder(librariesData?.libraries, refetchGetLibraries);

  const handleDragEndLibrary = (event: DragEndEvent) => {
    const next = moveOnDrop(libraries, event);
    if (!next) return;
    void saveOrder(
      next,
      () => patchLibrariesOrder({ libraryIds: next.map(({ libraryId }) => libraryId) }),
      'library_reorder',
    );
  };

  const handleDragEndBook = (event: DragEndEvent, libraryId: number) => {
    const library = libraries.find((item) => item.libraryId === libraryId);
    if (!library) return;
    const items = moveOnDrop(library.items, event);
    if (!items) return;
    void saveOrder(
      libraries.map((item) => (item === library ? { ...library, items } : item)),
      () =>
        patchLibrariesLibraryIdBooksOrder({
          libraryId,
          bookIds: items.map(({ bookId }) => bookId),
        }),
      'library_reorder_book',
    );
  };

  const [dialog, setDialog] = useState<LibrariesPageDialogType | null>(null);
  useDialogForward('create-shelf', () => setDialog('RegisterLibraryDialog'));
  const handleOpenDialog = (dialog: LibrariesPageDialogType) => {
    setDialog(dialog);
  };
  const handleCloseDialog = () => {
    setDialog(null);
  };

  const renderDialog = (dialog: LibrariesPageDialogType | null) => {
    switch (dialog) {
      case 'RegisterLibraryDialog':
        return (
          <RegisterLibraryDialog
            onLibraryRegistered={async () => {
              await refetchGetLibraries();
            }}
            onClose={handleCloseDialog}
          />
        );
      case 'ManageLibraryDialog':
        return (
          selectedLibrary && (
            <ManageLibraryDialog
              canDeleteLibrary={canDeleteLibrary(selectedLibrary)}
              libraryName={selectedLibrary.libraryName}
              onStartEdit={() => {
                handleClickToGoLibrary(selectedLibrary.libraryId);
              }}
              onOpenDialog={handleOpenDialog}
              onClose={handleCloseDialog}
            />
          )
        );

      case 'ShareLibraryImageDialog':
        const library = libraries.find(
          (library) => library.libraryId === selectedLibrary?.libraryId,
        );

        return (
          selectedLibrary &&
          library && (
            <ShareLibraryImageDialog
              libraryName={selectedLibrary.libraryName}
              imgs={library.items.map((item) => ({
                title: item.title,
                spine: item.spineImageUrl,
                cover: item.coverImageUrl,
              }))}
              onClose={handleCloseDialog}
            />
          )
        );
      case 'RenameLibraryDialog':
        return (
          selectedLibrary && (
            <RenameLibraryDialog
              libraryId={Number(selectedLibrary.libraryId)}
              name={selectedLibrary.libraryName}
              onLibraryRenamed={async () => {
                await refetchGetLibraries();
              }}
              onClose={handleCloseDialog}
            />
          )
        );
      case 'DeleteLibraryDialog':
        return (
          selectedLibrary && (
            <DeleteLibraryDialog
              libraryId={selectedLibrary.libraryId}
              libraryName={selectedLibrary.libraryName}
              onLibraryDeleted={async () => {
                await refetchGetLibraries();
              }}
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

  const dragGuide = '책장과 책을 드래그해 순서를 바꿀 수 있어요.';
  const anonymousSetting = user && (
    <Button
      leading={
        user.displayAnonymous ? (
          <Icon.CheckboxOnIcon color="secondary" />
        ) : (
          <Icon.CheckboxOffIcon color="secondary" />
        )
      }
      variant="ghost"
      size="small"
      aria-pressed={user.displayAnonymous}
      disabled={anonymityStatus.status === 'loading'}
      onClick={handleToggleAnonymous}
    >
      익명으로 감상 공개
    </Button>
  );

  return (
    <Layout>
      <Header />
      <Main>
        <Container>
          <ContentArea spacing="large">
            <Title
              level="main"
              description={!mobile && dragGuide}
              trailing={
                <>
                  {!mobile && anonymousSetting}
                  <IconButton
                    variant="secondary"
                    shape={mobile ? 'normal' : 'default'}
                    disabled={saving}
                    aria-label="책장 추가"
                    aria-haspopup="dialog"
                    className={styles.action}
                    onClick={handleClickRegisterLibrary}
                  >
                    <Icon.PlusIcon />
                  </IconButton>
                </>
              }
            >
              {mobile ? <h1 className={styles.heading}>나의 책장</h1> : '내 책장'}
            </Title>

            {loadStatus === 'loading' && <p role="status">책장을 불러오고 있어요.</p>}
            {loadStatus === 'error' ? (
              <div role="alert">
                책장을 불러오지 못했어요.
                <Button onClick={() => void refetchGetLibraries()}>다시 불러오기</Button>
              </div>
            ) : (
              failed &&
              librariesData && (
                <p role="alert">순서를 저장하지 못했어요. 책장과 책의 순서를 다시 확인해 주세요.</p>
              )
            )}
            <DragDropProvider onDragEnd={handleDragEndLibrary}>
              <Partition columns={1}>
                {libraries.map((library, index) => {
                  return (
                    <Sortable
                      key={library.libraryId}
                      as={Partition.Item}
                      disabled={saving}
                      id={library.libraryId}
                      index={index}
                    >
                      <div>
                        <Title
                          level="content"
                          sx={mobile ? { mt: 4, mb: 2 } : { mt: 6, mb: 5 }}
                          trailing={
                            <>
                              <Text
                                className={styles.count}
                                color="muted"
                                as={Link}
                                to={generatePath(ROUTES.LIBRARY, {
                                  libraryId: String(library.libraryId),
                                })}
                                onClick={handleGoToLibrary}
                              >
                                {library.items.length}
                                {mobile ? '권' : ' 권'}
                              </Text>
                              <IconButton
                                className={styles.action}
                                disabled={saving}
                                aria-label="책장 관리"
                                aria-haspopup="dialog"
                                onClick={() => {
                                  handleClickManageLibrary({
                                    libraryId: library.libraryId,
                                    libraryName: library.name,
                                    isDefault: library.isDefault,
                                  });
                                }}
                              >
                                <Icon.EllipsisIcon />
                              </IconButton>
                            </>
                          }
                        >
                          <Sortable.Handle
                            as={IconButton}
                            edge="start"
                            className={styles.handle}
                            aria-label={`${library.name} 책장 순서 변경`}
                          >
                            <Icon.DragHandleIcon />
                          </Sortable.Handle>

                          <Link
                            className={styles.name}
                            to={generatePath(ROUTES.LIBRARY, {
                              libraryId: String(library.libraryId),
                            })}
                            onClick={handleGoToLibrary}
                          >
                            {library.name}
                          </Link>
                        </Title>

                        <Showcase
                          className={styles.shelf}
                          role="region"
                          aria-label={`${library.name} 책등`}
                        >
                          <DragDropProvider
                            onDragEnd={(event) => {
                              handleDragEndBook(event, library.libraryId);
                            }}
                          >
                            {library.items.map((item, index) => {
                              return (
                                <Sortable
                                  key={item.bookId}
                                  disabled={saving}
                                  id={item.bookId}
                                  index={index}
                                  aria-label={`${item.title} 순서 변경`}
                                >
                                  <ConstrainedImgBox
                                    {...(!!item.spineImageUrl && {
                                      img: item.spineImageUrl,
                                    })}
                                    maxWidth={spineWidth}
                                    height={spineHeight}
                                    fallback={
                                      <ImageGradientBackground
                                        img={item.coverImageUrl}
                                        width={spineWidth}
                                        height={spineHeight}
                                      >
                                        <ResponsiveText sx={{ mt: 4 }} direction="vertical">
                                          <Text size="x-small">{item.title}</Text>
                                        </ResponsiveText>
                                      </ImageGradientBackground>
                                    }
                                  />
                                </Sortable>
                              );
                            })}
                          </DragDropProvider>
                        </Showcase>
                      </div>
                    </Sortable>
                  );
                })}
              </Partition>
            </DragDropProvider>
            {mobile && (
              <div className={styles.settings}>
                <Text color="secondary" size="small">
                  {dragGuide}
                </Text>
                {anonymousSetting}
              </div>
            )}
          </ContentArea>
        </Container>
      </Main>
      {dialogElement}
    </Layout>
  );
};
