import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { renderProvider } from '@/test/utils/render';
import { AuthorAvatar } from './AuthorAvatar';

const author = {
  displayName: '독자',
  memberId: 7,
  profileImageUrl: null,
  profileStatus: 'AVAILABLE',
};

it('공개 프로필은 안내창 없이 서재로 이동한다', async () => {
  const onActivate = vi.fn();
  renderProvider(<AuthorAvatar author={author} onActivate={onActivate} />);
  const link = screen.getByRole('link', { name: '독자 서재' });
  expect(link).toHaveAttribute('href', '/members/7/library');
  await userEvent.setup().click(link);
  expect(onActivate).toHaveBeenCalledWith(false);
});

it.each([{ anonymous: true }, { profileStatus: 'WITHDRAWN' }, { memberId: null }])(
  '비공개 프로필은 링크 없이 안내만 연다 %o',
  async (changes) => {
    const onActivate = vi.fn();
    renderProvider(<AuthorAvatar author={{ ...author, ...changes }} onActivate={onActivate} />);
    expect(screen.queryByRole('link')).toBeNull();
    const user = userEvent.setup();
    await user.tab();
    await user.keyboard('{Enter}');
    expect(onActivate).toHaveBeenCalledWith(true);
  },
);
