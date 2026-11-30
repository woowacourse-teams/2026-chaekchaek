import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { devNull, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { getReviewScope } from './review-scope.ts';

const frontendFile = 'frontend/packages/code-review/example.txt';
const remoteBranch = 'remote-review';

function git(cwd: string, ...args: string[]) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: 'pipe' });
}

function commitFiles(cwd: string, message: string, files: Record<string, string>) {
  Object.entries(files).forEach(([path, content]) => {
    const file = join(cwd, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content);
  });
  git(cwd, 'add', '--', ...Object.keys(files));
  git(
    cwd,
    '-c',
    'user.name=Code Review Test',
    '-c',
    'user.email=review@example.invalid',
    'commit',
    '-m',
    message,
  );

  return git(cwd, 'rev-parse', 'HEAD').trim();
}

let fixtureDirectory: string | undefined;
let remote: string;
let local: string;
let commandDirectory: string;
let initialSha: string;

beforeEach(() => {
  vi.stubEnv('GIT_CONFIG_NOSYSTEM', '1');
  vi.stubEnv('GIT_CONFIG_GLOBAL', devNull);

  fixtureDirectory = mkdtempSync(join(tmpdir(), 'code-review-scope-'));
  remote = join(fixtureDirectory, 'remote');
  local = join(fixtureDirectory, 'local');
  commandDirectory = join(local, 'frontend/packages/code-review');

  git(fixtureDirectory, 'init', '--template=', `--initial-branch=${remoteBranch}`, remote);
  initialSha = commitFiles(remote, 'Initial frontend', { [frontendFile]: 'initial\n' });
  git(fixtureDirectory, 'clone', '--origin', 'origin', remote, local);
});

afterEach(() => {
  vi.unstubAllEnvs();
  if (fixtureDirectory) rmSync(fixtureDirectory, { recursive: true, force: true });
});

test('다른 원격의 추적 설정을 바꾸고 최신 origin 기준으로 frontend 누적 diff를 반환한다', async () => {
  git(remote, 'branch', 'previous-review');
  git(local, 'remote', 'add', 'secondary', remote);
  git(local, 'fetch', 'secondary');
  git(local, 'branch', '--set-upstream-to=secondary/previous-review');

  const baseSha = commitFiles(remote, 'Advance remote', { [frontendFile]: 'remote baseline\n' });
  // Fetch by path to advance the local branch while leaving its remote-tracking ref stale.
  git(local, 'fetch', remote, `refs/heads/${remoteBranch}`);
  git(local, 'merge', '--ff-only', 'FETCH_HEAD');
  expect(git(local, 'rev-parse', `refs/remotes/origin/${remoteBranch}`).trim()).toBe(initialSha);

  commitFiles(local, 'First local change', {
    [frontendFile]: 'first local line\nintermediate line\n',
    'notes.txt': 'outside frontend\n',
  });
  const headSha = commitFiles(local, 'Second local change', {
    [frontendFile]: 'first local line\nfinal local line\n',
  });

  const scope = await getReviewScope(commandDirectory);

  expect(scope).toEqual({
    baseSha,
    headSha,
    diff: git(local, 'diff', baseSha, headSha, '--', 'frontend/'),
  });
  expect(scope.diff).toContain('+first local line');
  expect(scope.diff).toContain('+final local line');
  expect(scope.diff).not.toContain('intermediate line');
  expect(scope.diff).not.toContain('notes.txt');
  expect(git(local, 'rev-parse', '--symbolic-full-name', '@{upstream}').trim()).toBe(
    `refs/remotes/origin/${remoteBranch}`,
  );
});

test('추적 설정이 없으면 같은 이름의 origin 브랜치를 추적하고 리뷰 범위를 반환한다', async () => {
  git(local, 'branch', '--unset-upstream');
  const headSha = commitFiles(local, 'Local frontend change', { [frontendFile]: 'local change\n' });

  const scope = await getReviewScope(commandDirectory);

  expect(scope).toEqual({
    baseSha: initialSha,
    headSha,
    diff: git(local, 'diff', initialSha, headSha, '--', 'frontend/'),
  });
  expect(git(local, 'rev-parse', '--symbolic-full-name', '@{upstream}').trim()).toBe(
    `refs/remotes/origin/${remoteBranch}`,
  );
});

test('같은 이름의 origin 브랜치가 없으면 추적 설정을 남기고 리뷰 범위를 특정하지 못한다', async () => {
  const localBranch = 'local-only';
  const branchRef = `refs/heads/${localBranch}`;
  git(local, 'switch', '-c', localBranch);

  await expect(async () => getReviewScope(commandDirectory)).rejects.toThrow(
    '리뷰 범위를 특정할 수 없습니다',
  );
  expect(git(local, 'config', '--get', `branch.${localBranch}.remote`).trim()).toBe('origin');
  expect(git(local, 'config', '--get', `branch.${localBranch}.merge`).trim()).toBe(branchRef);
  expect(git(remote, 'for-each-ref', '--format=%(refname)', branchRef).trim()).toBe('');
});

test('원격 브랜치가 앞서면 리뷰 범위를 반환하지 않는다', async () => {
  const remoteSha = commitFiles(remote, 'Advance remote', { [frontendFile]: 'remote change\n' });

  await expect(async () => getReviewScope(commandDirectory)).rejects.toThrow();
  expect(git(local, 'rev-parse', '@{upstream}').trim()).toBe(remoteSha);
});

test('원격 브랜치와 로컬 브랜치의 이력이 갈라지면 리뷰 범위를 반환하지 않는다', async () => {
  const remoteSha = commitFiles(remote, 'Advance remote', { [frontendFile]: 'remote change\n' });
  commitFiles(local, 'Advance local', { [frontendFile]: 'local change\n' });

  await expect(async () => getReviewScope(commandDirectory)).rejects.toThrow();
  expect(git(local, 'rev-parse', '@{upstream}').trim()).toBe(remoteSha);
});
