import { isWebView } from '@/configs/webview';

import { Button, DataInfo, Surface, Icon } from '@chaekchaek/design-system';

import Yes24LogoImg from './imgs/yes24.svg';

import type { BookInfoProps } from './BookInfo.types';

export const BookInfo = ({
  title,
  publisher,
  category,
  publishedDate,
  isbn13,
  authors,
  translators,
  isRegisteredInMyLibrary,
  onRegisterBookToLibrary,
  purchaseUrl,
}: BookInfoProps) => {
  const formattedCategory = category?.replace(/\s*>\s*/g, ' > ');

  return (
    <>
      {onRegisterBookToLibrary && (
        <Surface variant="outlined" spacing="medium">
          {isRegisteredInMyLibrary ? (
            <Button
              sx={{ mt: 4 }}
              block
              variant="accent"
              leading={<Icon.CheckIcon />}
              onClick={onRegisterBookToLibrary}
            >
              담았어요
            </Button>
          ) : (
            <Button sx={{ mt: 4 }} block variant="primary" onClick={onRegisterBookToLibrary}>
              내 서재에 담기
            </Button>
          )}
        </Surface>
      )}
      <DataInfo sx={{ mt: 4 }} heading={title ? undefined : '책 정보'}>
        {title && <DataInfo.Item title="제목" content={title} />}
        {publisher && <DataInfo.Item title="출판사" content={publisher} />}
        {formattedCategory && <DataInfo.Item title="분류" content={formattedCategory} />}
        {publishedDate && <DataInfo.Item title="출간일" content={publishedDate} />}
        {isbn13 && <DataInfo.Item title="ISBN" content={isbn13} />}
        {!!authors?.length && <DataInfo.Item title="작가" content={authors.join(', ')} />}
        {!!translators?.length && <DataInfo.Item title="옮김" content={translators.join(', ')} />}
      </DataInfo>
      {purchaseUrl && /^https:\/\//i.test(purchaseUrl) && (
        <Button
          as="a"
          variant="ghost"
          block
          sx={{ mt: 4 }}
          href={purchaseUrl}
          target={isWebView ? '_self' : '_blank'}
          rel="noopener noreferrer"
        >
          <img src={Yes24LogoImg} alt="yes24" />
          에서 보기
        </Button>
      )}
    </>
  );
};
