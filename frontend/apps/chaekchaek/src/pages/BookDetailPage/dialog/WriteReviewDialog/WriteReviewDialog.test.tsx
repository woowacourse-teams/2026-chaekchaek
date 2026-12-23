import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import type { AuthContextValue } from '@/contexts/AuthContext';
import * as reviews from '@/services/apis/booksBookIdReviews/repository';
import * as ratings from '@/services/apis/booksByIsbnIsbn13Rating/repository';
import * as isbnReviews from '@/services/apis/booksByIsbnIsbn13Reviews/repository';
import {
  defaultLoggedAuthContextValue,
  defaultNonLoggedAuthContextValue,
  renderProvider,
} from '@/test/utils/render';

import { WriteReviewDialog } from './WriteReviewDialog';
import type { WriteReviewDialogProps } from './WriteReviewDialog.types';

vi.mock('@/analytics/track', () => ({ track: vi.fn() }));

const isbn = '9788936433598';
const setup = (
  props: Partial<WriteReviewDialogProps> = {},
  auth: AuthContextValue = defaultLoggedAuthContextValue,
) => {
  const onClose = vi.fn();
  const onReviewWritten = vi.fn();
  renderProvider(
    <WriteReviewDialog
      bookId={1}
      isbn={isbn}
      myRating={undefined}
      onReviewWritten={onReviewWritten}
      onClose={onClose}
      {...props}
    />,
    { auth },
  );
  return {
    user: userEvent.setup(),
    content: screen.getByRole('textbox', { name: /감상/ }),
    quote: screen.getByRole('textbox', { name: /인상 깊은 문구/ }),
    spoiler: screen.getByRole('checkbox', { name: '스포일러 포함' }),
    submit: screen.getByRole('button', { name: '감상 남기기' }),
    onClose,
    onReviewWritten,
  };
};

describe('WriteReviewDialog', () => {
  it('공백만으로 제출할 수 없고 본문과 인용의 최대 길이를 지킨다', async () => {
    const { content, quote, spoiler, submit, user } = setup();
    expect(content).toBeRequired();
    expect(submit).toBeDisabled();
    expect(screen.getByText('0 / 1,000')).toBeVisible();
    expect(screen.getByText('선택 안 함')).toBeVisible();
    await user.type(content, '   ');
    await user.tab();
    expect(screen.getByText('감상을 입력해 주세요.')).toBeVisible();
    expect(submit).toBeDisabled();
    await user.clear(content);
    await user.paste('책'.repeat(1001));
    expect(content).toHaveValue('책'.repeat(1000));
    expect(screen.getByText('1,000 / 1,000')).toBeVisible();
    expect(submit).toBeEnabled();
    await user.click(quote);
    await user.paste('글'.repeat(501));
    expect(quote).toHaveValue('글'.repeat(500));
    await user.click(spoiler);
    expect(spoiler).toBeChecked();
    await user.click(spoiler);
    expect(spoiler).not.toBeChecked();
  });

  it('계정의 익명 닉네임과 기존 별점을 표시한다', () => {
    const account = { ...defaultLoggedAuthContextValue.user, displayAnonymous: true };
    setup({ myRating: 4 }, { ...defaultLoggedAuthContextValue, user: account });
    expect(screen.getByText('4점, 좋았어요')).toBeVisible();
    expect(screen.getByText('익명 공개')).toBeVisible();
    expect(screen.getByText(new RegExp(account.anonymousNickname))).toBeVisible();
    expect(screen.queryByRole('checkbox', { name: /익명/ })).not.toBeInTheDocument();
  });

  it('닫기와 취소 요청에서 폐기를 거절하면 작성 내용이 유지된다', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const { content, quote, user, onClose } = setup();
    await user.type(content, '내 감상');
    await user.type(quote, '첫 문장');
    const close = screen.getByRole('button', { name: /닫기/ });
    await user.click(close);
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }));
    expect(confirm).toHaveBeenCalledTimes(2);
    expect(onClose).not.toHaveBeenCalled();
    expect(content).toHaveValue('내 감상');
    expect(quote).toHaveValue('첫 문장');
    confirm.mockReturnValue(true);
    await user.click(close);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('저장 중 중복 제출을 막고 실패하면 입력과 재시도 기회를 유지한다', async () => {
    let rejectRequest!: () => void;
    const post = vi
      .spyOn(reviews, 'postBooksBookIdReviews')
      .mockReturnValueOnce(
        new Promise<undefined>((_, reject) => {
          rejectRequest = reject;
        }),
      )
      .mockResolvedValueOnce(undefined);
    const putRating = vi.spyOn(ratings, 'putBooksByIsbnIsbn13Rating');
    const { content, quote, spoiler, user, submit, onClose, onReviewWritten } = setup();
    await user.type(content, '내 감상');
    await user.type(quote, '인용문');
    await user.click(spoiler);
    await user.dblClick(submit);
    expect(submit).toBeDisabled();
    expect(post).toHaveBeenCalledOnce();
    rejectRequest();
    expect(await screen.findByText(/감상을 저장하지 못했어요/)).toBeVisible();
    expect(content).toHaveValue('내 감상');
    expect(onClose).not.toHaveBeenCalled();
    expect(onReviewWritten).not.toHaveBeenCalled();
    await user.click(submit);
    await waitFor(() => expect(onReviewWritten).toHaveBeenCalledOnce());
    expect(onClose).toHaveBeenCalledOnce();
    expect(post).toHaveBeenLastCalledWith(
      { bookId: 1, content: '내 감상', quote: '인용문', isSpoiler: true },
      undefined,
    );
    expect(putRating).not.toHaveBeenCalled();
  });

  it('감상 저장 후 별점만 실패하면 감상을 중복 작성하지 않고 별점만 재시도한다', async () => {
    const post = vi.spyOn(reviews, 'postBooksBookIdReviews').mockResolvedValue(undefined);
    const putRating = vi
      .spyOn(ratings, 'putBooksByIsbnIsbn13Rating')
      .mockRejectedValueOnce(new Error())
      .mockResolvedValueOnce({} as Awaited<ReturnType<typeof ratings.putBooksByIsbnIsbn13Rating>>);
    const { content, user, submit, onReviewWritten } = setup();
    await user.type(content, '내 감상');
    await user.click(screen.getByRole('radio', { name: '5점' }));
    await user.click(submit);
    await user.click(await screen.findByRole('button', { name: '별점 다시 저장' }));
    await waitFor(() => expect(onReviewWritten).toHaveBeenCalledOnce());
    expect(post).toHaveBeenCalledOnce();
    expect(putRating).toHaveBeenCalledTimes(2);
    expect(putRating).toHaveBeenLastCalledWith({ isbn13: isbn, rating: 5 });
  });

  it('미등록 도서는 ISBN과 게스트 토큰으로 작성하고 공백뿐인 인용은 생략한다', async () => {
    const post = vi.spyOn(isbnReviews, 'postBooksByIsbnIsbn13Reviews').mockResolvedValue(undefined);
    const { content, quote, user, submit } = setup(
      { bookId: null },
      {
        ...defaultNonLoggedAuthContextValue,
        guest: {
          guestToken: 'token',
          actorType: 'GUEST',
          actorId: 2,
          nickname: '참새',
          expiresAt: '',
        },
      },
    );
    expect(screen.queryByRole('radiogroup', { name: '별점' })).not.toBeInTheDocument();
    await user.type(content, '내 감상');
    await user.type(quote, '   ');
    await user.click(submit);
    expect(post).toHaveBeenCalledWith(
      { isbn13: isbn, content: '내 감상', isSpoiler: false },
      { guestToken: 'token' },
    );
  });
});
