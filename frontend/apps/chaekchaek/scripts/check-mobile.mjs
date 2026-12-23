// Node 24, playwright-core, Chrome or Playwright WebKit. Test the built app entirely with intercepted requests.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  bookNotInLibraryResponse as book,
  emptyBookReviewsResponse,
} from '../src/pages/BookDetailPage/BookDetailPage.fixtures.ts';
import { feedReviewsPage1 } from '../src/pages/BookFeedPage/BookFeedPage.fixtures.ts';

import { librariesBeforeBookRegistrationResponse } from '../src/shared/RegisterBookToLibrary/RegisterBookToLibraryDialog.fixtures.ts';

const { chromium, webkit } = createRequire(import.meta.url)('playwright-core');
const dist = resolve(dirname(fileURLToPath(import.meta.url)), '../dist');
const origin = 'https://chaekchaek.test';
const books = Array.from({ length: 10 }, (_, i) => ({
  ...book,
  isbn13: String(Number(book.isbn13) + i),
  bookId: book.bookId + i,
  title: i ? '추천 도서 ' + i : book.title,
}));
const fixtures = {
  '/api/v1/members/me': {
    nickname: '테스트',
    memberId: 1,
    actorId: 1,
    actorType: 'MEMBER',
    accountStatus: 'ACTIVE',
  },
  '/api/v2/libraries': librariesBeforeBookRegistrationResponse,
  '/api/v1/home/popular-books': { books },
  '/api/v1/home/latest-reviews': feedReviewsPage1,
  '/api/v1/feed/reviews': { ...feedReviewsPage1, nextPage: null },
  '/api/v1/books': { totalCount: 1, nextPage: null, items: [{ ...book, reviewCount: 2 }] },
  ['/api/v2/books/by-isbn/' + book.isbn13]: book,
  ['/api/v1/books/' + book.bookId + '/reviews']: emptyBookReviewsResponse,
};
const useWebKit = process.argv.includes('--webkit');
const browser = useWebKit ? await webkit.launch() : await chromium.launch({ channel: 'chrome' });
console.log('Engine', useWebKit ? 'WebKit' : 'Chrome', browser.version());
let failed = false;
try {
  for (const width of useWebKit ? [390, 320, 768] : [390, 320, 768, 1163, 1440]) {
    const mobile = width < 768;
    const page = await browser.newPage({
      viewport: { width, height: 844 },
      isMobile: mobile,
      hasTouch: mobile,
    });
    const errors = [];
    page.setDefaultTimeout(6000);
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/*', async (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) {
        if (route.request().resourceType() === 'image')
          return route.fulfill({ path: resolve(dist, 'icons/chaekchaek-180.png') });
        return route.abort();
      }
      if (url.pathname.startsWith('/api/'))
        return route.fulfill({ json: fixtures[url.pathname] ?? {} });
      const file = resolve(dist, '.' + url.pathname);
      if (file.startsWith(dist + sep) && existsSync(file)) return route.fulfill({ path: file });
      return route.fulfill({ path: resolve(dist, 'index.html') });
    });
    const check = async (step) => {
      const metrics = await page.evaluate(async () => {
        await document.fonts.ready;
        const doc = document.documentElement;
        const outside = [...document.querySelectorAll('body *')]
          .filter((el) => el.getBoundingClientRect().right > doc.clientWidth + 1)
          .slice(0, 4)
          .map((el) => el.className?.toString().slice(0, 65));
        return { viewport: doc.clientWidth, content: doc.scrollWidth, outside };
      });
      console.log(width, step, JSON.stringify(metrics));
      if (metrics.viewport !== width || metrics.content > width + 1) failed = true;
    };
    const activate = (locator) => (mobile ? locator.tap() : locator.click());
    try {
      await page.goto(origin + '/landing');
      const start = page.locator('a[href="/intro"]').first();
      await start.waitFor();
      await check('landing');
      await activate(start);
      await page
        .locator('a[href="/books/' + book.isbn13 + '"]')
        .first()
        .waitFor();
      await check('intro');
      if (mobile) {
        const tabs = page.locator('[data-main-nav] a');
        assert.deepEqual(await tabs.allTextContents(), ['홈', '피드', '발견', '내 서재']);
        const nav = await page.locator('[data-main-nav]').boundingBox();
        assert.ok(nav && Math.abs(nav.y + nav.height - 844) < 2, JSON.stringify(nav));
        await activate(page.getByRole('button', { name: '다음 책' }));
        await page.getByText('추천 도서 1', { exact: false }).first().waitFor();
      }
      await activate(
        page.getByRole('link', { name: mobile ? '발견' : '책 제목이나 작가 검색', exact: true }),
      );
      const input = page.getByRole('textbox', { name: '책 검색' });
      await input.fill(book.title);
      await input.press('Enter');
      const add = page.getByRole('button', {
        name: mobile ? '책 담기' : '내 서재에 담기',
        exact: true,
      });
      await add.waitFor();
      assert.equal(await add.evaluate((el) => getComputedStyle(el).cursor), 'pointer');
      await check('search');
      await activate(page.getByRole('link', { name: book.title + ' 책 표지', exact: true }));
      await page.waitForURL('**/books/' + book.isbn13);
      await add.waitFor();
      await check('detail');
      if (mobile) {
        assert.ok(await page.locator('[data-main-nav]').isHidden());
        const write = page.getByRole('button', { name: /이 순간의 감상 남기기/ });
        const box = await write.boundingBox();
        assert.ok(box && box.y >= 0 && box.y + box.height <= 844, JSON.stringify(box));
        await activate(write);
        const form = page.getByRole('dialog', { name: '감상 남기기' });
        await form.waitFor();
        const sheet = await form.locator('.ui-Dialog-Container').boundingBox();
        assert.ok(sheet && Math.abs(sheet.y + sheet.height - 844) < 2);
        await page.goBack();
        await form.waitFor({ state: 'detached' });
        assert.ok(page.url().endsWith('/books/' + book.isbn13));
        await page.goForward();
        await form.waitFor();
        await page.goBack();
        await form.waitFor({ state: 'detached' });
      }
      await activate(add);
      const dialog = page.getByRole('dialog', { name: '책장 선택하기' });
      await dialog.getByText('다시 읽고 싶은 책').waitFor();
      const submit = dialog.getByRole('button', { name: '이 책장에 담기', exact: true });
      assert.ok(await submit.isDisabled());
      await activate(dialog.locator('label').filter({ has: page.getByRole('checkbox') }));
      assert.ok(await submit.isEnabled());
      const bounds = await submit.boundingBox();
      assert.ok(
        bounds &&
          bounds.x >= 0 &&
          bounds.x + bounds.width <= width &&
          bounds.y + bounds.height <= 844,
        JSON.stringify(bounds),
      );
      await page.keyboard.press('Escape');
      await dialog.waitFor({ state: 'detached' });
      assert.ok(
        await add.evaluate(
          (el) => document.activeElement === el || document.activeElement === document.body,
        ),
      );

      if (mobile) await activate(page.getByRole('button', { name: '이전 화면' }));
      else await page.goBack();
      await add.waitFor();
      assert.equal(await input.inputValue(), book.title);
      assert.equal(new URL(page.url()).searchParams.get('query'), book.title);
      await activate(page.getByRole('link', { name: '피드', exact: true }));
      await page.getByText(feedReviewsPage1.reviews[0].content, { exact: true }).first().waitFor();
      await check('feed');
      const footer = page.locator('.ui-Entry-Footer').first();
      const divider = await footer.getByRole('separator').boundingBox();
      const like = await footer.getByRole('button', { name: /좋아요/ }).boundingBox();
      const replies = await footer.getByText(/^답글/).boundingBox();
      assert.ok(divider && divider.height === 1, JSON.stringify(divider));
      assert.ok(
        like && replies && Math.abs(like.y - replies.y) < 1,
        JSON.stringify({ like, replies }),
      );
      await activate(page.getByRole('link', { name: '내 서재', exact: true }));
      await page.getByRole('link', { name: '다시 읽고 싶은 책' }).waitFor();
      await check('libraries');
      await activate(page.getByRole('button', { name: '책장 추가' }));
      const create = page.getByRole('dialog', { name: '새 책장 만들기' });
      await create.getByRole('textbox').fill('읽을 책');
      const save = create.getByRole('button', { name: '만들기' });
      await save.scrollIntoViewIfNeeded();
      const box = await save.boundingBox();
      assert.ok(
        box && box.x >= 0 && box.x + box.width <= width && box.y + box.height <= 844,
        JSON.stringify(box),
      );
      await activate(create.getByRole('button', { name: '대화상자 닫기' }));
      await create.waitFor({ state: 'detached' });
      assert.deepEqual(errors, []);
      console.log('PASS', useWebKit ? 'WebKit' : 'Chrome', width);
    } catch (error) {
      console.error(
        width,
        page.url(),
        error.message,
        errors,
        (await page.locator('body').innerText()).slice(0, 160),
      );
      failed = true;
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}
if (failed) process.exitCode = 1;
