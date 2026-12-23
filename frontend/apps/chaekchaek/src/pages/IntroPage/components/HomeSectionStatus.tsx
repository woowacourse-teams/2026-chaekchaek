import { Button } from '@chaekchaek/design-system';

import styles from './HomeSectionStatus.module.css';

type HomeSectionStatusProps = {
  section: '인기 도서' | '최근 감상';
  failed: boolean;
  onRetry: () => void;
};

export const HomeSectionStatus = ({ section, failed, onRetry }: HomeSectionStatusProps) => {
  const subject = section === '인기 도서' ? '인기 도서를' : '최근 감상을';
  return (
    <div className={styles.notice} role="status">
      <p>
        {subject} {failed ? '불러오지 못했어요.' : '불러오고 있어요.'}
      </p>
      {failed && (
        <Button variant="secondary" aria-label={section + ' 다시 불러오기'} onClick={onRetry}>
          다시 불러오기
        </Button>
      )}
    </div>
  );
};
