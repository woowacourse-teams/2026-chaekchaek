import { execFile, type ChildProcess } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Writable } from 'node:stream';

import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { reviewCode } from './code-review.ts';
import type { ReviewScope } from './review-scope.ts';

vi.mock('node:child_process', () => ({ execFile: vi.fn() }));

const codex = vi.mocked(execFile);
const guideline = '발견한 문제는 한국어로 설명하고 판단 근거를 함께 적는다.';
const scope: ReviewScope = {
  baseSha: 'a'.repeat(40),
  headSha: 'b'.repeat(40),
  diff: [
    'diff --git a/frontend/example.ts b/frontend/example.ts',
    '--- a/frontend/example.ts',
    '+++ b/frontend/example.ts',
    '@@ -1 +1 @@',
    '-export const limit = 1;',
    '+export const limit = 2;',
  ].join('\n'),
};
const emptyReview = { inlineComments: [], overallComment: null };

let repository: string;

function mockCodexRun(output: string, error: Error | null = null) {
  const stdin = new Writable({
    write(_chunk, _encoding, done) {
      done();
    },
  });
  codex.mockImplementation((_command, _args, _options, callback) => {
    stdin.once('finish', () => callback?.(error, output, ''));
    return { stdin } as ChildProcess;
  });
  return vi.spyOn(stdin, 'end');
}

beforeEach(() => {
  codex.mockReset();
  repository = mkdtempSync(join(tmpdir(), 'code-review-codex-'));
  const frontend = join(repository, 'frontend');
  mkdirSync(frontend);
  writeFileSync(join(frontend, 'AGENTS.md'), `## Code Review\n\n- ${guideline}\n`);
});

afterEach(() => {
  if (repository) rmSync(repository, { recursive: true, force: true });
});

test('읽기 전용 Codex에 리뷰 지침과 diff를 전달하고 관련 정의부와 호출부 확인을 요청한다', async () => {
  const endStdin = mockCodexRun(JSON.stringify(emptyReview));

  await reviewCode(repository, scope);

  expect(codex).toHaveBeenCalledOnce();
  const [command, args, options] = codex.mock.lastCall ?? [];
  expect(command).toBe('codex');
  expect(args?.[0]).toBe('exec');
  const sandboxIndex = args?.indexOf('--sandbox') ?? -1;
  expect(sandboxIndex).toBeGreaterThan(0);
  expect(args?.[sandboxIndex + 1]).toBe('read-only');
  expect(options?.cwd).toBe(repository);

  expect(endStdin).toHaveBeenCalledOnce();
  const prompt = endStdin.mock.lastCall?.[0];
  expect(prompt).toContain(scope.baseSha);
  expect(prompt).toContain(scope.headSha);
  expect(prompt).toContain(scope.diff);
  expect(prompt).toContain(guideline);
  expect(prompt).toContain('정의부');
  expect(prompt).toContain('호출부');
});

test('파일 경로와 줄 번호가 있는 지적과 전반 의견을 별도 필드로 반환한다', async () => {
  const review = {
    inlineComments: [
      {
        path: 'frontend/example.ts',
        line: 1,
        body: '이 상한값을 사용하는 호출부도 확인해 주세요.',
      },
    ],
    overallComment: '상한값 변경이 호출부에 미치는 영향을 확인해 주세요.',
  };
  mockCodexRun(JSON.stringify(review));

  expect(await reviewCode(repository, scope)).toEqual(review);
});

test('Codex에 지적할 내용이 없으면 빈 리뷰 결과를 반환한다', async () => {
  mockCodexRun(JSON.stringify(emptyReview));

  expect(await reviewCode(repository, scope)).toEqual(emptyReview);
});

test('Codex 실행이 실패하면 리뷰 결과를 반환하지 않는다', async () => {
  mockCodexRun('', new Error('Codex 실행 실패'));

  await expect(reviewCode(repository, scope)).rejects.toThrow();
  expect(codex).toHaveBeenCalledOnce();
});
