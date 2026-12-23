import type { ReactNode } from 'react';

import type { GetFeedReviews } from '@/services/apis/feedReviews/repository.types';

export type BookFeedReview = Awaited<ReturnType<GetFeedReviews>>['reviews'][number];

export type BookFeedProps = {
  review: BookFeedReview;
  onOpen?: (link: HTMLAnchorElement) => void;
  renderShelfButton: ((isbn: string) => ReactNode) | undefined;
};
