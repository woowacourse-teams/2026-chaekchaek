export type AuthorAvatarProps = {
  author: {
    displayName: string;
    profileImageUrl: string | null;
    memberId?: number | null;
    profileStatus?: string;
    anonymous?: boolean;
  };
  size?: 'small' | 'medium';
  onActivate: (unavailable: boolean) => void;
};
