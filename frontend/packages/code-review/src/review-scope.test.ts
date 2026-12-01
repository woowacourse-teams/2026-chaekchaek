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
    originBranchExists: true,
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
    originBranchExists: true,
  });
  expect(git(local, 'rev-parse', '--symbolic-full-name', '@{upstream}').trim()).toBe(
    `refs/remotes/origin/${remoteBranch}`,
  );
});

test('origin 브랜치가 삭제됐으면 남아 있는 원격 추적 ref를 기준으로 리뷰 범위를 반환한다', async () => {
  const originRef = `refs/remotes/origin/${remoteBranch}`;
  git(remote, 'switch', '-c', 'remaining-branch');
  git(remote, 'branch', '-d', remoteBranch);
  git(local, 'config', '--local', 'fetch.prune', 'true');
  const headSha = commitFiles(local, 'Local frontend change', { [frontendFile]: 'local change\n' });

  expect(git(remote, 'for-each-ref', '--format=%(refname)', `refs/heads/${remoteBranch}`)).toBe('');
  expect(git(local, 'rev-parse', originRef).trim()).toBe(initialSha);

  const scope = await getReviewScope(commandDirectory);

  expect(scope).toEqual({
    baseSha: initialSha,
    headSha,
    diff: git(local, 'diff', initialSha, headSha, '--', 'frontend/'),
    originBranchExists: false,
  });
  expect(git(local, 'rev-parse', originRef).trim()).toBe(initialSha);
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

test('첫 리뷰에서 더 가까운 기준 커밋이 하나면 그 커밋 이후의 변경을 반환한다', () => {
  git(remote, 'branch', 'fe-develop');
  git(local, 'fetch', 'origin', 'refs/heads/fe-develop');
  git(local, 'switch', '-c', 'feature/a');
  const baseSha = commitFiles(local, 'Parent feature', { [frontendFile]: 'feature A\n' });
  git(local, 'push', 'origin', 'feature/a');
  git(local, 'switch', '-c', 'feature/b');
  const headSha = commitFiles(local, 'Child feature', {
    [frontendFile]: 'feature A\nfeature B\n',
  });

  expect(getReviewScope(commandDirectory)).toEqual({
    baseSha,
    headSha,
    diff: git(local, 'diff', baseSha, headSha, '--', 'frontend/'),
    originBranchExists: false,
    baseInference: 'unique-candidate',
  });
});

test('복사한 브랜치의 첫 리뷰에서 원본 브랜치의 복사 시점까지의 변경을 제외한다', () => {
  const parentOnlyFile = 'frontend/parent-only.txt';
  git(local, 'branch', 'fe-develop');
  git(local, 'switch', '-c', 'feature/a');
  const baseSha = commitFiles(local, 'Parent feature at copy', {
    [parentOnlyFile]: 'feature A\n',
  });
  git(local, 'branch', '-c', 'feature/a', 'feature/b');
  commitFiles(local, 'Parent feature after copy', {
    [parentOnlyFile]: 'continued feature A\n',
  });
  git(local, 'switch', 'feature/b');
  const headSha = commitFiles(local, 'Child feature', { [frontendFile]: 'feature B\n' });

  const scope = getReviewScope(commandDirectory);

  expect(scope).toEqual({
    baseSha,
    headSha,
    diff: git(local, 'diff', baseSha, headSha, '--', 'frontend/'),
    originBranchExists: false,
    baseInference: 'unique-candidate',
  });
  expect(scope.diff).not.toContain(parentOnlyFile);
  expect(scope.diff).toContain('+feature B');
});

test('첫 리뷰에서 기준 커밋 후보가 여러 개면 fe-develop 공통 조상 이후의 변경을 모두 반환한다', () => {
  git(local, 'branch', 'fe-develop');
  git(local, 'switch', '-c', 'feature/a');
  commitFiles(local, 'First feature', { [frontendFile]: 'feature A\n' });
  git(local, 'push', 'origin', 'feature/a');
  git(local, 'switch', '-c', 'feature/b');
  git(local, 'branch', '-d', 'feature/a');
  commitFiles(local, 'Second feature', { [frontendFile]: 'feature A\nfeature B\n' });
  git(local, 'switch', '-c', 'feature/c');
  const headSha = commitFiles(local, 'Third feature', {
    [frontendFile]: 'feature A\nfeature B\nfeature C\n',
  });

  const scope = getReviewScope(commandDirectory);

  expect(scope).toEqual({
    baseSha: initialSha,
    headSha,
    diff: git(local, 'diff', initialSha, headSha, '--', 'frontend/'),
    originBranchExists: false,
    baseInference: 'ambiguous-candidates',
  });
  expect(scope.diff).toContain('+feature B');
});

test('유일한 후보가 현재 브랜치 생성 이후의 커밋이면 첫 리뷰에서 fe-develop을 기준으로 삼는다', () => {
  git(local, 'branch', 'fe-develop');
  git(local, 'switch', '-c', 'feature/b');
  commitFiles(local, 'First local change', { [frontendFile]: 'first feature change\n' });
  git(local, 'branch', 'feature/c');
  const headSha = commitFiles(local, 'Second local change', {
    [frontendFile]: 'first feature change\nsecond feature change\n',
  });

  const scope = getReviewScope(commandDirectory);

  expect(scope).toEqual({
    baseSha: initialSha,
    headSha,
    diff: git(local, 'diff', initialSha, headSha, '--', 'frontend/'),
    originBranchExists: false,
    baseInference: 'ambiguous-candidates',
  });
  expect(scope.diff).toContain('+first feature change');
});

test('첫 리뷰에서 가까운 기준 후보와 로컬 fe-develop ref가 없으면 origin의 fe-develop을 조회한다', () => {
  git(remote, 'switch', '-c', 'fe-develop');
  const baseSha = commitFiles(remote, 'Development baseline', {
    [frontendFile]: 'development baseline\n',
  });
  git(local, 'fetch', remote, 'refs/heads/fe-develop');
  git(local, 'switch', '-c', 'feature/first', 'FETCH_HEAD');
  const headSha = commitFiles(local, 'First local feature', {
    [frontendFile]: 'development baseline\nfirst feature\n',
  });

  expect(getReviewScope(commandDirectory)).toEqual({
    baseSha,
    headSha,
    diff: git(local, 'diff', baseSha, headSha, '--', 'frontend/'),
    originBranchExists: false,
    baseInference: 'no-candidate',
  });
});

test('첫 리뷰에서 origin/fe-develop만 갱신하고 다른 원격 추적 ref는 보존한다', () => {
  const developOnlyFile = 'frontend/develop-only.txt';
  const originDevelop = 'refs/remotes/origin/fe-develop';
  const deletedTrackingRef = 'refs/remotes/origin/deleted-branch';
  const unfetchedTrackingRef = 'refs/remotes/origin/unfetched-branch';
  git(remote, 'branch', 'fe-develop');
  git(remote, 'branch', 'deleted-branch');
  git(local, 'fetch', 'origin');
  git(remote, 'branch', '-d', 'deleted-branch');
  git(remote, 'switch', 'fe-develop');
  const baseSha = commitFiles(remote, 'Development change', {
    [developOnlyFile]: 'development only\n',
  });
  git(remote, 'branch', 'unfetched-branch');
  git(local, 'fetch', remote, 'refs/heads/fe-develop');
  git(local, 'switch', '-c', 'fe-develop', 'FETCH_HEAD');
  git(local, 'switch', '-c', 'feature/first');
  const headSha = commitFiles(local, 'First feature change', { [frontendFile]: 'feature only\n' });
  git(local, 'config', '--local', 'fetch.prune', 'true');

  expect(git(local, 'rev-parse', originDevelop).trim()).toBe(initialSha);
  expect(git(local, 'rev-parse', 'refs/heads/fe-develop').trim()).toBe(baseSha);

  const scope = getReviewScope(commandDirectory);

  expect(scope).toEqual({
    baseSha,
    headSha,
    diff: git(local, 'diff', baseSha, headSha, '--', 'frontend/'),
    originBranchExists: false,
    baseInference: 'no-candidate',
  });
  expect(scope.diff).not.toContain(developOnlyFile);
  expect(git(local, 'rev-parse', originDevelop).trim()).toBe(baseSha);
  expect(git(local, 'rev-parse', deletedTrackingRef).trim()).toBe(initialSha);
  expect(git(local, 'for-each-ref', '--format=%(refname)', unfetchedTrackingRef)).toBe('');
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
