import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { renderProvider } from '@/test/utils/render';
import { BookFan } from './BookFan';

it.each([0, 1, 6, 10])(
  '도서 %i권 중 최대 6개 표지를 표시하고 모든 책을 선택할 수 있다',
  async (count) => {
    const books = Array.from({ length: count }, (_, i) => ({
      title: '도서 ' + i,
      isbn13: String(i),
      bookId: i,
      authors: ['작가'],
      reviewCount: i,
      replyCount: 0,
      coverImageUrl: '/cover.png',
    }));
    const user = userEvent.setup();
    const { container } = renderProvider(<BookFan books={books} onOpen={vi.fn()} />);
    expect(container.querySelectorAll('img')).toHaveLength(Math.min(6, count));
    if (count < 2) expect(screen.queryByRole('button')).toBeNull();
    for (const book of books) {
      expect(screen.getByRole('link', { name: book.title })).toHaveAttribute(
        'href',
        '/books/' + book.isbn13,
      );
      if (count > 1) await user.click(screen.getByRole('button', { name: '다음 책' }));
    }
    if (count > 1) {
      await user.keyboard('{ArrowLeft}');
      expect(screen.getByRole('link', { name: '도서 ' + (count - 1) })).toBeVisible();
    }
  },
);
