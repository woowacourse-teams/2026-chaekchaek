import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { publishReviewComments } from './review-publication.ts';
import type { GitHubCommitComment } from './review-result.ts';

const originUrl = 'https://github.com/example-team/example-repo.git';
const commitsUrl = 'https://api.github.com/repos/example-team/example-repo/commits';
const token = 'fixture-github-token';
const inline = {
  commitSha: 'a'.repeat(40),
  body: '이 변경의 호출부를 확인해 주세요.',
  path: 'frontend/example.ts',
  position: 7,
} satisfies GitHubCommitComment;
const overall = {
  commitSha: 'b'.repeat(40),
  body: '전체 변경에서 책임 분리를 확인해 주세요.',
} satisfies GitHubCommitComment;

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

test('인라인 지적은 변경 커밋의 diff 위치에 게시하고 전반 의견은 마지막 커밋에 게시한다', async () => {
  fetchMock.mockImplementation(async () => Response.json({ id: 123 }, { status: 201 }));

  await publishReviewComments(originUrl, [inline, overall], token);

  expect(fetchMock).toHaveBeenCalledTimes(2);
  const requests = fetchMock.mock.calls.map(([input, init]) => new Request(input, init));
  requests.forEach((request) => {
    expect(request.method).toBe('POST');
    expect(request.headers.get('Authorization')).toBe(`Bearer ${token}`);
    expect(request.headers.get('Content-Type')).toContain('application/json');
  });

  const inlineRequest = requests.find(
    (request) => request.url === `${commitsUrl}/${inline.commitSha}/comments`,
  );
  await expect(inlineRequest?.json()).resolves.toEqual({
    body: inline.body,
    path: inline.path,
    position: inline.position,
  });

  const overallRequest = requests.find(
    (request) => request.url === `${commitsUrl}/${overall.commitSha}/comments`,
  );
  await expect(overallRequest?.json()).resolves.toEqual({ body: overall.body });
});

test('기록할 댓글이 없으면 GitHub 요청을 보내지 않는다', async () => {
  await publishReviewComments(originUrl, [], token);

  expect(fetchMock).not.toHaveBeenCalled();
});

test('GitHub가 기록 요청을 거절하면 HTTP 상태를 포함한 오류를 전달한다', async () => {
  fetchMock.mockResolvedValue(Response.json({ message: 'Forbidden' }, { status: 403 }));

  await expect(async () => publishReviewComments(originUrl, [inline], token)).rejects.toThrow(
    /403/,
  );
  expect(fetchMock).toHaveBeenCalledOnce();
});
