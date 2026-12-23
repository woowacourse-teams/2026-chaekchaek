import { generatePath, Link } from 'react-router-dom';
import { Avatar } from '@chaekchaek/design-system';

import { ROUTES } from '@/constants/routes';
import type { AuthorAvatarProps } from './AuthorAvatar.types';

export const AuthorAvatar = ({ author, size = 'medium', onActivate }: AuthorAvatarProps) => {
  const { memberId, profileStatus, profileImageUrl, anonymous, displayName } = author;
  if (!memberId || anonymous || (profileStatus && profileStatus !== 'AVAILABLE')) {
    return (
      <Avatar
        as="button"
        type="button"
        aria-label={displayName + ' 프로필 안내'}
        img={profileImageUrl}
        size={size}
        onClick={() => onActivate(true)}
      />
    );
  }
  return (
    <Avatar
      as={Link}
      aria-label={displayName + ' 서재'}
      img={profileImageUrl}
      size={size}
      to={generatePath(ROUTES.LEGACY_MEMBER_LIBRARY, { memberId: String(memberId) })}
      onClick={() => onActivate(false)}
    />
  );
};
