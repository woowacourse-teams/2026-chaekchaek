import { FloatingButton, Icon } from '@chaekchaek/design-system';

export const ScrollToTopButton = () => {
  const handleClick = () => {
    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    });
  };

  return (
    <FloatingButton aria-label="맨 위로" variant="primary" onClick={handleClick}>
      <Icon.LongArrowUpIcon color="inverse" />
    </FloatingButton>
  );
};
