import { readFileSync } from 'node:fs';
import { env } from 'node:process';

import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import prepareReviewPublication from './review-publication.ts';
import type { GitHubCommitComment } from './review-result.ts';
import { git } from './review-scope.ts';

vi.mock('node:fs', () => ({ readFileSync: vi.fn() }));
vi.mock('./review-scope.ts', () => ({ git: vi.fn() }));

const repository = '/fixture/repository';
const originUrl = 'https://github.com/example-team/example-repo.git';
const commitsUrl = 'https://api.github.com/repos/example-team/example-repo/commits';
const token = 'fixture-github-token';
const tokenFile = new URL('../.env', import.meta.url);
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
const gitMock = vi.mocked(git);
const readFileMock = vi.mocked(readFileSync);

beforeEach(() => {
  fetchMock.mockReset();
  gitMock.mockReset();
  gitMock.mockReturnValue(`${originUrl}\n`);
  readFileMock.mockReset();
  vi.stubEnv('GITHUB_TOKEN', token);
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

test('인라인 지적은 변경 커밋의 diff 위치에 게시하고 전반 의견은 마지막 커밋에 게시한다', async () => {
  fetchMock.mockImplementation(async () => Response.json({ id: 123 }, { status: 201 }));

  const publication = prepareReviewPublication(repository, [inline, overall]);

  expect(publication).not.toBeNull();
  expect(gitMock).toHaveBeenCalledExactlyOnceWith(
    repository,
    'remote',
    'get-url',
    '--push',
    'origin',
  );
  expect(fetchMock).not.toHaveBeenCalled();

  await publication?.publish();

  expect(readFileMock).not.toHaveBeenCalled();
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

test('기록할 댓글이 없으면 토큰과 원격 설정 없이 준비를 생략한다', () => {
  vi.stubEnv('GITHUB_TOKEN', undefined);

  expect(prepareReviewPublication(repository, [])).toBeNull();
  expect(readFileMock).not.toHaveBeenCalled();
  expect(gitMock).not.toHaveBeenCalled();
  expect(fetchMock).not.toHaveBeenCalled();
});

test('환경 변수에 토큰이 없으면 패키지의 .env에서 읽고 프로세스 환경은 유지한다', async () => {
  const fileToken = 'fixture-file-token';
  vi.stubEnv('GITHUB_TOKEN', undefined);
  readFileMock.mockReturnValue(`GITHUB_TOKEN="${fileToken}" # fixture\n`);
  fetchMock.mockResolvedValue(Response.json({ id: 123 }, { status: 201 }));

  const publication = prepareReviewPublication(repository, [inline]);

  expect(readFileMock).toHaveBeenCalledExactlyOnceWith(tokenFile, 'utf8');
  expect(env.GITHUB_TOKEN).toBeUndefined();
  expect(fetchMock).not.toHaveBeenCalled();

  await publication?.publish();

  const authorization = fetchMock.mock.calls.map(([input, init]) =>
    new Request(input, init).headers.get('Authorization'),
  );
  expect(authorization).toEqual([`Bearer ${fileToken}`]);
  expect(env.GITHUB_TOKEN).toBeUndefined();
});

test('토큰이 없으면 원격 설정을 조회하거나 GitHub 요청을 보내기 전에 실패한다', () => {
  vi.stubEnv('GITHUB_TOKEN', undefined);
  readFileMock.mockImplementation(() => {
    throw Object.assign(new Error('Missing fixture'), { code: 'ENOENT' });
  });

  expect(() => prepareReviewPublication(repository, [inline])).toThrow(/GITHUB_TOKEN/);
  expect(readFileMock).toHaveBeenCalledExactlyOnceWith(tokenFile, 'utf8');
  expect(gitMock).not.toHaveBeenCalled();
  expect(fetchMock).not.toHaveBeenCalled();
});

test('패키지의 .env를 읽을 권한이 없으면 파일 오류를 전달한다', () => {
  const error = Object.assign(new Error('Unreadable fixture'), { code: 'EACCES' });
  vi.stubEnv('GITHUB_TOKEN', undefined);
  readFileMock.mockImplementation(() => {
    throw error;
  });

  expect(() => prepareReviewPublication(repository, [inline])).toThrow(error);
  expect(gitMock).not.toHaveBeenCalled();
  expect(fetchMock).not.toHaveBeenCalled();
});

test('origin의 푸시 URL이 GitHub 저장소를 가리키지 않으면 준비 중에 실패한다', () => {
  gitMock.mockReturnValue('https://example.com/example-team/example-repo.git\n');

  expect(() => prepareReviewPublication(repository, [inline])).toThrow(/GitHub/);
  expect(fetchMock).not.toHaveBeenCalled();
});

test('GitHub가 기록 요청을 거절하면 HTTP 상태를 포함한 오류를 전달한다', async () => {
  fetchMock.mockResolvedValue(Response.json({ message: 'Forbidden' }, { status: 403 }));
  const publication = prepareReviewPublication(repository, [inline]);

  await expect(publication?.publish()).rejects.toThrow(/403/);
  expect(fetchMock).toHaveBeenCalledOnce();
});
