import { screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { renderProvider } from '@/test/utils/render';
import { SocialLoginButton } from './components/SocialLoginButton';

vi.mock('@/configs/webview', () => ({ isWebView: true }));

it('웹뷰는 내부 Google 인증 대신 외부 브라우저용 로그인 주소만 제공한다', () => {
  renderProvider(<SocialLoginButton provider="google" />);
  expect(screen.queryByRole('button', { name: /Google/ })).not.toBeInTheDocument();
  const link = screen.getByRole('link', { name: '브라우저에서 계속하기' });
  expect(link).toHaveAttribute('href', '/login?external=1');
  expect(link).toHaveAttribute('target', '_blank');
  expect(link).toHaveAttribute('rel', 'noopener noreferrer');
});
