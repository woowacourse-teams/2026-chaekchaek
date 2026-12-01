import { execFile, type ChildProcess } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { env } from 'node:process';
import { Writable } from 'node:stream';

import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import prepareReviewPublication from './review-publication.ts';
import type { GitHubCommitComment } from './review-result.ts';
import { git } from './review-scope.ts';

vi.mock('node:child_process', () => ({ execFile: vi.fn() }));
vi.mock('node:fs', () => ({ readFileSync: vi.fn() }));
vi.mock('./review-scope.ts', () => ({ git: vi.fn() }));

const repository = '/fixture/repository';
const repositoryUrl = 'https://github.com/example-team/example-repo';
const originUrl = `${repositoryUrl}.git`;
const commitsUrl = 'https://api.github.com/repos/example-team/example-repo/commits';
const token = 'fixture-github-token';
const tokenFile = new URL('../.env', import.meta.url);
const inline = {
  commitSha: 'a'.repeat(40),
  body: '이 변경의 호출부를 확인해 주세요.',
  path: 'frontend/example.ts',
  line: 11,
  position: 7,
} satisfies GitHubCommitComment;
const overall = {
  commitSha: 'b'.repeat(40),
  body: '전체 변경에서 책임 분리를 확인해 주세요.',
} satisfies GitHubCommitComment;
const inlineUrl = `${repositoryUrl}/commit/${inline.commitSha}#commitcomment-123`;
const overallUrl = `${repositoryUrl}/commit/${overall.commitSha}#commitcomment-124`;

const fetchMock = vi.fn<typeof fetch>();
const ghMock = vi.mocked(execFile);
const gitMock = vi.mocked(git);
const readFileMock = vi.mocked(readFileSync);

function mockSavedGhAuth(postOutput: readonly string[], postError: Error | null = null) {
  const payloads: string[] = [];
  ghMock.mockImplementation((_command, args, _options, callback) => {
    if (args?.[0] === 'auth') {
      queueMicrotask(() => callback?.(null, '', ''));
      return {} as ChildProcess;
    }

    let payload = '';
    const stdin = new Writable({
      write(chunk, _encoding, done) {
        payload += String(chunk);
        done();
      },
    });
    stdin.once('finish', () => {
      const stdout = postOutput[payloads.length] ?? '';
      payloads.push(payload);
      callback?.(postError, stdout, '');
    });
    return { stdin } as ChildProcess;
  });
  return payloads;
}

beforeEach(() => {
  fetchMock.mockReset();
  ghMock.mockReset();
  ghMock.mockImplementation((_command, _args, _options, callback) => {
    const error = Object.assign(new Error('gh not found'), { code: 'ENOENT' });
    queueMicrotask(() => callback?.(error, '', ''));
    return {} as ChildProcess;
  });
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
  fetchMock
    .mockResolvedValueOnce(Response.json({ html_url: inlineUrl }, { status: 201 }))
    .mockResolvedValueOnce(Response.json({ html_url: overallUrl }, { status: 201 }));

  const publication = await prepareReviewPublication(repository, [inline, overall]);

  expect(publication).not.toBeNull();
  expect(gitMock).toHaveBeenCalledExactlyOnceWith(
    repository,
    'remote',
    'get-url',
    '--push',
    'origin',
  );
  expect(fetchMock).not.toHaveBeenCalled();

  await expect(publication?.publish()).resolves.toEqual([
    { ...inline, htmlUrl: inlineUrl },
    { ...overall, htmlUrl: overallUrl },
  ]);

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

test('게시 응답에 링크가 없거나 유효하지 않아도 댓글을 재시도하지 않는다', async () => {
  fetchMock
    .mockResolvedValueOnce(Response.json({ id: 123 }, { status: 201 }))
    .mockResolvedValueOnce(Response.json({ html_url: 'invalid-url' }, { status: 201 }));

  const publication = await prepareReviewPublication(repository, [inline, overall]);

  await expect(publication?.publish()).resolves.toEqual([inline, overall]);
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

test('기록할 댓글이 없으면 gh 인증, 토큰, 원격 설정을 확인하지 않는다', async () => {
  vi.stubEnv('GITHUB_TOKEN', undefined);

  await expect(prepareReviewPublication(repository, [])).resolves.toBeNull();
  expect(ghMock).not.toHaveBeenCalled();
  expect(readFileMock).not.toHaveBeenCalled();
  expect(gitMock).not.toHaveBeenCalled();
  expect(fetchMock).not.toHaveBeenCalled();
});

test('환경 변수에 토큰이 없으면 패키지의 .env에서 읽고 프로세스 환경은 유지한다', async () => {
  const fileToken = 'fixture-file-token';
  vi.stubEnv('GITHUB_TOKEN', undefined);
  readFileMock.mockReturnValue(`GITHUB_TOKEN="${fileToken}" # fixture\n`);
  fetchMock.mockResolvedValue(Response.json({ id: 123 }, { status: 201 }));

  const publication = await prepareReviewPublication(repository, [inline]);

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

test('저장한 gh 인증과 토큰이 모두 없으면 원격 설정 조회 전에 실패한다', async () => {
  vi.stubEnv('GITHUB_TOKEN', undefined);
  readFileMock.mockImplementation(() => {
    throw Object.assign(new Error('Missing fixture'), { code: 'ENOENT' });
  });

  await expect(prepareReviewPublication(repository, [inline])).rejects.toThrow(/GITHUB_TOKEN/);
  expect(readFileMock).toHaveBeenCalledExactlyOnceWith(tokenFile, 'utf8');
  expect(gitMock).not.toHaveBeenCalled();
  expect(fetchMock).not.toHaveBeenCalled();
});

test('패키지의 .env를 읽을 권한이 없으면 파일 오류를 전달한다', async () => {
  const error = Object.assign(new Error('Unreadable fixture'), { code: 'EACCES' });
  vi.stubEnv('GITHUB_TOKEN', undefined);
  readFileMock.mockImplementation(() => {
    throw error;
  });

  await expect(prepareReviewPublication(repository, [inline])).rejects.toThrow(error);
  expect(gitMock).not.toHaveBeenCalled();
  expect(fetchMock).not.toHaveBeenCalled();
});

test('origin의 푸시 URL이 GitHub 저장소를 가리키지 않으면 준비 중에 실패한다', async () => {
  gitMock.mockReturnValue('https://example.com/example-team/example-repo.git\n');

  await expect(prepareReviewPublication(repository, [inline])).rejects.toThrow(/GitHub/);
  expect(fetchMock).not.toHaveBeenCalled();
});

test('GitHub가 기록 요청을 거절하면 HTTP 상태를 포함한 오류를 전달한다', async () => {
  fetchMock.mockResolvedValue(Response.json({ message: 'Forbidden' }, { status: 403 }));
  const publication = await prepareReviewPublication(repository, [inline]);

  await expect(publication?.publish()).rejects.toThrow(/403/);
  expect(fetchMock).toHaveBeenCalledOnce();
});

test('저장된 gh 인증을 우선 사용하고 커밋별 댓글 JSON을 gh api의 표준 입력으로 보낸다', async () => {
  vi.stubEnv('GH_TOKEN', 'fixture-gh-token');
  const payloads = mockSavedGhAuth([`${inlineUrl}\n`, `${overallUrl}\n`]);

  const publication = await prepareReviewPublication(repository, [inline, overall]);

  expect(ghMock).toHaveBeenCalledOnce();
  expect(ghMock.mock.lastCall?.[1]).toEqual([
    'auth',
    'status',
    '--hostname',
    'github.com',
    '--active',
  ]);

  await expect(publication?.publish()).resolves.toEqual([
    { ...inline, htmlUrl: inlineUrl },
    { ...overall, htmlUrl: overallUrl },
  ]);

  expect(ghMock).toHaveBeenCalledTimes(3);
  ghMock.mock.calls.forEach(([command, , options]) => {
    expect(command).toBe('gh');
    expect(options).toMatchObject({ cwd: repository, env: expect.any(Object) });
    expect(options?.env?.GH_TOKEN).toBeUndefined();
    expect(options?.env?.GITHUB_TOKEN).toBeUndefined();
  });
  const posts = ghMock.mock.calls.slice(1);
  [inline, overall].forEach((comment, index) => {
    expect(posts[index]?.[1]).toEqual(
      expect.arrayContaining([
        'api',
        '--hostname',
        'github.com',
        '--method',
        'POST',
        '--input',
        '-',
        '--jq',
        '.html_url',
        `repos/example-team/example-repo/commits/${comment.commitSha}/comments`,
      ]),
    );
    expect(posts[index]?.[1]).not.toContain('--silent');
  });
  expect(payloads.map((payload) => JSON.parse(payload) as unknown)).toEqual([
    { body: inline.body, path: inline.path, position: inline.position },
    { body: overall.body },
  ]);
  expect(readFileMock).not.toHaveBeenCalled();
  expect(fetchMock).not.toHaveBeenCalled();
});

test('gh의 게시 요청이 실패하면 다음 댓글과 토큰을 사용한 재시도를 건너뛴다', async () => {
  mockSavedGhAuth([], new Error('gh comment POST failed'));

  const publication = await prepareReviewPublication(repository, [inline, overall]);

  await expect(publication?.publish()).rejects.toThrow();
  expect(ghMock).toHaveBeenCalledTimes(2);
  expect(readFileMock).not.toHaveBeenCalled();
  expect(fetchMock).not.toHaveBeenCalled();
});
