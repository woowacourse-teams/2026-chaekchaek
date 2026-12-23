export type FeedType = 'ALL' | 'MINE';
export type SortType = 'LATEST' | 'OLDEST' | 'POPULAR';

export type RecentReply = {
  replyId: number;
  author: {
    displayName: string;
    profileImageUrl: string;
  };
  createdAt: string;
  content: string;
  likedByMe: boolean;
  likeCount: number;
};

export type BookReview = {
  reviewId: number;
  chapter?: string;
  author: {
    memberId?: number | null;
    actorType?: 'MEMBER' | 'GUEST';
    profileStatus?: 'AVAILABLE' | 'UNAVAILABLE' | 'WITHDRAWN';
    displayName: string;
    profileImageUrl: string;
    mine: boolean;
  };
  createdAt: string;
  content: string;
  quote?: string;
  likedByMe: boolean;
  likeCount: number;
  replyCount: number;
  isSpoiler: boolean;
  recentReplies: RecentReply[];
};

export type BookReviewsProps = {
  isMobile: boolean;
  isBookLoaded: boolean;
  isEmpty: boolean;
  bookId?: number;
  isbn: string;
  feed: FeedType;
  sort: SortType;
  count: number | undefined;
  myRating: number | undefined;
  reviews: BookReview[] | undefined;
  onFeedChange: (feed: FeedType) => void;
  onSortChange: (sort: SortType) => void;
  onReviewsRefresh: () => void;
  onReplyCountChange: (delta: number) => void;
};
