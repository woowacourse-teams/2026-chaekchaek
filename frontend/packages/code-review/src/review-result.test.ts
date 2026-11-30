import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { devNull, tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { prepareReviewComments } from './review-result.ts';
import type { ReviewScope } from './review-scope.ts';

const changedPath = 'frontend/example.ts';
const unchangedPath = 'frontend/unchanged.ts';
const changedLineText = 'export const limit = 2;\n';
const finding = { path: changedPath, line: 2, body: '상한값을 사용하는 호출부를 확인해 주세요.' };
const overallComment = '호출부와 함께 변경의 영향을 확인해 주세요.';

let repository: string;
let scope: ReviewScope;
let changedCommit: string;

function git(...args: string[]) {
  return execFileSync('git', args, { cwd: repository, encoding: 'utf8', stdio: 'pipe' });
}

function commit(message: string) {
  git('add', '--', 'frontend/');
  git('commit', '-m', message);
  return git('rev-parse', 'HEAD').trim();
}

beforeEach(() => {
  vi.stubEnv('GIT_CONFIG_NOSYSTEM', '1');
  vi.stubEnv('GIT_CONFIG_GLOBAL', devNull);

  repository = mkdtempSync(join(tmpdir(), 'code-review-result-'));
  git('init', '--template=', '--initial-branch=review');
  git('config', '--local', 'user.name', 'Review Result Test');
  git('config', '--local', 'user.email', 'review@example.invalid');
  mkdirSync(join(repository, 'frontend'));
  writeFileSync(join(repository, unchangedPath), 'export const stable = true;\n');
  const baseSha = commit('Baseline');

  writeFileSync(join(repository, changedPath), changedLineText);
  changedCommit = commit('Add the reviewed line');
  writeFileSync(join(repository, changedPath), `export const label = 'limit';\n${changedLineText}`);
  const headSha = commit('Insert a line above the reviewed line');

  scope = { baseSha, headSha, diff: git('diff', baseSha, headSha, '--', 'frontend/') };
});

afterEach(() => {
  vi.unstubAllEnvs();
  if (repository) rmSync(repository, { recursive: true, force: true });
});

test('인라인 지적을 해당 줄이 바뀐 커밋의 diff 위치로 변환하고 전반 의견은 마지막 커밋에 연결한다', async () => {
  const comments = await prepareReviewComments(repository, scope, {
    inlineComments: [finding],
    overallComment,
  });

  expect(comments).toHaveLength(2);
  expect(comments).toContainEqual({
    commitSha: changedCommit,
    path: changedPath,
    position: 1,
    body: finding.body,
  });
  expect(comments).toContainEqual({ commitSha: scope.headSha, body: overallComment });
});

test('인라인 지적과 전반 의견이 모두 없으면 댓글을 만들지 않는다', async () => {
  expect(
    await prepareReviewComments(repository, scope, { inlineComments: [], overallComment: null }),
  ).toEqual([]);
});

test.each([
  ['응답이 객체가 아닌 경우', null],
  ['인라인 지적 배열이 없는 경우', { overallComment: null }],
  ['전반 의견의 형식이 잘못된 경우', { inlineComments: [], overallComment: 1 }],
  [
    '줄 번호가 문자열인 경우',
    { inlineComments: [{ ...finding, line: '2' }], overallComment: null },
  ],
  [
    '지적 본문이 비어 있는 경우',
    { inlineComments: [{ ...finding, body: ' ' }], overallComment: null },
  ],
])('%s 리뷰 정보를 거부한다', async (_description, review) => {
  await expect(async () => prepareReviewComments(repository, scope, review)).rejects.toThrow();
});

test.each([
  ['변경되지 않은 파일을 가리키면', { ...finding, path: unchangedPath, line: 1 }],
  ['실제로 존재하지 않는 줄을 가리키면', { ...finding, line: 3 }],
])('%s 인라인 댓글로 변환하지 않는다', async (_description, inlineComment) => {
  await expect(async () =>
    prepareReviewComments(repository, scope, {
      inlineComments: [inlineComment],
      overallComment: null,
    }),
  ).rejects.toThrow();
});
