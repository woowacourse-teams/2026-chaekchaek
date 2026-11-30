import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { devNull, tmpdir } from 'node:os';
import { join } from 'node:path';
import { execPath } from 'node:process';
import { fileURLToPath } from 'node:url';

import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { pushReviewScope } from './push-review.ts';
import { getReviewScope } from './review-scope.ts';

const branch = 'feature/review-push';
const branchRef = `refs/heads/${branch}`;
const frontendFile = 'frontend/example.ts';

let fixture: string;
let origin: string;
let local: string;

function git(cwd: string, ...args: string[]) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: 'pipe' }).trimEnd();
}

function commitFrontend(cwd: string, message: string, value: number) {
  writeFileSync(join(cwd, frontendFile), `export const value = ${value};\n`);
  git(cwd, 'add', '--', frontendFile);
  git(
    cwd,
    '-c',
    'user.name=Review Push Test',
    '-c',
    'user.email=review@example.invalid',
    'commit',
    '-m',
    message,
  );
  return git(cwd, 'rev-parse', 'HEAD');
}

beforeEach(() => {
  ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_COMMON_DIR', 'GIT_INDEX_FILE'].forEach((name) => {
    vi.stubEnv(name, undefined);
  });
  vi.stubEnv('GIT_CONFIG_NOSYSTEM', '1');
  vi.stubEnv('GIT_CONFIG_GLOBAL', devNull);

  fixture = mkdtempSync(join(tmpdir(), 'code-review-push-'));
  origin = join(fixture, 'origin.git');
  local = join(fixture, 'local');
  git(fixture, 'init', '--bare', '--template=', `--initial-branch=${branch}`, origin);
  git(fixture, 'init', '--template=', `--initial-branch=${branch}`, local);
  git(local, 'remote', 'add', 'origin', origin);
  mkdirSync(join(local, 'frontend'));
  commitFrontend(local, 'Baseline', 1);
  git(local, 'push', '--set-upstream', 'origin', branch);
});

afterEach(() => {
  vi.unstubAllEnvs();
  if (fixture) rmSync(fixture, { recursive: true, force: true });
});

test('리뷰 범위를 특정한 뒤 origin의 추적 브랜치에 푸시한다', async () => {
  const secondary = join(fixture, 'secondary.git');
  git(fixture, 'init', '--bare', '--template=', secondary);
  git(local, 'remote', 'add', 'secondary', secondary);
  git(local, 'config', '--local', 'remote.pushDefault', 'secondary');
  const reviewedSha = commitFrontend(local, 'Reviewed frontend change', 2);

  const scope = getReviewScope(join(local, 'frontend'));

  expect(scope.headSha).toBe(reviewedSha);
  expect(git(origin, 'rev-parse', branchRef)).toBe(scope.baseSha);

  await pushReviewScope(local, scope);

  expect(git(origin, 'rev-parse', branchRef)).toBe(reviewedSha);
  expect(git(secondary, 'for-each-ref', '--format=%(refname)', branchRef)).toBe('');
});

test('범위를 특정한 뒤 로컬 브랜치가 전진해도 리뷰 범위의 끝 커밋까지만 푸시한다', async () => {
  const reviewedSha = commitFrontend(local, 'Reviewed frontend change', 2);
  const scope = getReviewScope(local);
  const laterSha = commitFrontend(local, 'Unreviewed frontend change', 3);

  await pushReviewScope(local, scope);

  expect(git(origin, 'rev-parse', branchRef)).toBe(reviewedSha);
  expect(git(local, 'rev-parse', branchRef)).toBe(laterSha);
});

test('범위를 특정한 뒤 원격 이력이 갈라지면 원격 커밋을 보존한다', async () => {
  commitFrontend(local, 'Reviewed frontend change', 2);
  const scope = getReviewScope(local);
  const other = join(fixture, 'other');
  git(fixture, 'clone', origin, other);
  const remoteSha = commitFrontend(other, 'Concurrent origin change', 3);
  git(other, 'push', 'origin', branch);

  await expect(async () => pushReviewScope(local, scope)).rejects.toThrow();

  expect(git(origin, 'rev-parse', branchRef)).toBe(remoteSha);
});

test('CLI에서 리뷰 범위를 특정할 수 없으면 원격 브랜치를 생성하지 않는다', () => {
  git(local, 'switch', '-c', 'new-review');
  const cli = fileURLToPath(new URL('./cli.ts', import.meta.url));

  const result = spawnSync(execPath, [cli], { cwd: join(local, 'frontend'), encoding: 'utf8' });

  expect(result.status).toBe(1);
  expect(result.stderr).toContain('리뷰 범위를 특정할 수 없습니다');
  expect(git(origin, 'for-each-ref', '--format=%(refname)', 'refs/heads/new-review')).toBe('');
});
