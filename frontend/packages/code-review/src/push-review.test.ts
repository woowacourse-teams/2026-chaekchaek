import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { devNull, tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { env, execPath } from 'node:process';
import { fileURLToPath } from 'node:url';

import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { pushReviewScope } from './push-review.ts';
import { getReviewScope } from './review-scope.ts';

const branch = 'feature/review-push';
const branchRef = `refs/heads/${branch}`;
const frontendFile = 'frontend/example.ts';
const overallComment = '로컬 커밋에 대한 전반 의견입니다.';

let fixture: string;
let origin: string;
let local: string;
let ghInvocation: string;

function git(cwd: string, ...args: string[]) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: 'pipe' }).trimEnd();
}

function commit(cwd: string, message: string) {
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

function commitFrontend(cwd: string, message: string, value: number) {
  writeFileSync(join(cwd, frontendFile), `export const value = ${value};\n`);
  git(cwd, 'add', '--', frontendFile);
  return commit(cwd, message);
}

function reviewLocalCommit(
  baseSha: string,
  { hasGitHubToken = true, publishSameHeadConcurrently = false } = {},
) {
  writeFileSync(join(local, 'frontend/AGENTS.md'), '# Code Review\n');
  git(local, 'add', '--', 'frontend/AGENTS.md');
  const headSha = commitFrontend(local, 'Reviewed frontend change', 2);
  const reviewedRef = git(local, 'symbolic-ref', 'HEAD');
  git(local, 'remote', 'set-url', '--push', 'origin', 'git@github.com:fixture/code-review.git');

  const response = JSON.stringify({ inlineComments: [], overallComment });
  const prompt = join(fixture, 'codex-prompt.txt');
  const bin = join(fixture, 'bin');
  writeFileSync(
    join(bin, 'codex'),
    `#!/usr/bin/env node
const { readFileSync, writeFileSync } = require('node:fs');
const prompt = readFileSync(0, 'utf8');
writeFileSync(${JSON.stringify(prompt)}, prompt);
if (!prompt.includes('baseSha: ${baseSha}\\n') || !prompt.includes('+export const value = 2;')) {
  process.stderr.write('Expected the review base and local committed diff\\n');
  process.exitCode = 1;
} else {
  process.stdout.write(${JSON.stringify(response)});
}
`,
    { mode: 0o755 },
  );

  const ssh = join(bin, 'ssh');
  const concurrentPush = publishSameHeadConcurrently
    ? `execFileSync('git', ['fetch', '--no-tags', ${JSON.stringify(local)}, ${JSON.stringify(`${headSha}:${reviewedRef}`)}], {
  cwd: ${JSON.stringify(origin)}, stdio: 'pipe',
});`
    : '';
  writeFileSync(
    ssh,
    `#!/usr/bin/env node
const { execFileSync, spawnSync } = require('node:child_process');
${concurrentPush}
const result = spawnSync('git', ['receive-pack', ${JSON.stringify(origin)}], { stdio: 'inherit' });
process.exitCode = result.status ?? 1;
`,
    { mode: 0o755 },
  );

  const publication = join(fixture, 'publication.json');
  const htmlUrl = `https://github.com/fixture/code-review/commit/${headSha}#commitcomment-123`;
  const mockGitHub = join(fixture, 'mock-github.mjs');
  const tokenFile = new URL('../.env', import.meta.url).href;
  writeFileSync(
    mockGitHub,
    `import { execFileSync } from 'node:child_process';
import fs, { writeFileSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';

// Keep publication tests independent of the developer's package .env.
const readFileSync = fs.readFileSync;
fs.readFileSync = (path, ...options) => {
  if (path instanceof URL && path.href === ${JSON.stringify(tokenFile)}) return '';
  return readFileSync(path, ...options);
};
syncBuiltinESMExports();

globalThis.fetch = async (url, options) => {
  const request = new Request(url, options);
  const remoteHead = execFileSync('git', ['rev-parse', '--verify', ${JSON.stringify(reviewedRef)}], {
    cwd: ${JSON.stringify(origin)}, encoding: 'utf8', stdio: 'pipe',
  }).trimEnd();
  writeFileSync(${JSON.stringify(publication)}, JSON.stringify({
    url: request.url,
    method: request.method,
    body: await request.json(),
    remoteHead,
  }));
  return Response.json({ html_url: ${JSON.stringify(htmlUrl)} }, { status: 201 });
};
`,
  );

  const cli = fileURLToPath(new URL('./cli.ts', import.meta.url));
  const result = spawnSync(execPath, ['--import', mockGitHub, cli], {
    cwd: join(local, 'frontend'),
    encoding: 'utf8',
    env: {
      ...env,
      GITHUB_TOKEN: hasGitHubToken ? 'fixture-token' : undefined,
      GIT_ALLOW_PROTOCOL: 'file:ssh',
      GIT_SSH: ssh,
      GIT_SSH_COMMAND: undefined,
      GIT_SSH_VARIANT: 'simple',
    },
  });
  return { headSha, result, publication, prompt, htmlUrl };
}

function expectPublishedReview(publication: string, headSha: string) {
  expect(JSON.parse(readFileSync(publication, 'utf8'))).toEqual({
    url: `https://api.github.com/repos/fixture/code-review/commits/${headSha}/comments`,
    method: 'POST',
    body: { body: overallComment },
    remoteHead: headSha,
  });
}

beforeEach(() => {
  ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_COMMON_DIR', 'GIT_INDEX_FILE'].forEach((name) => {
    vi.stubEnv(name, undefined);
  });
  vi.stubEnv('GIT_CONFIG_NOSYSTEM', '1');
  vi.stubEnv('GIT_CONFIG_GLOBAL', devNull);

  fixture = mkdtempSync(join(tmpdir(), 'code-review-push-'));
  const bin = join(fixture, 'bin');
  mkdirSync(bin);
  ghInvocation = join(fixture, 'gh-invoked');
  writeFileSync(
    join(bin, 'gh'),
    `#!/usr/bin/env node
require('node:fs').writeFileSync(${JSON.stringify(ghInvocation)}, '');
process.exitCode = 1;
`,
    { mode: 0o755 },
  );
  vi.stubEnv('PATH', `${bin}${delimiter}${env.PATH ?? ''}`);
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

test('CLI가 삭제된 origin 브랜치를 리뷰하고 복원한 뒤 댓글을 게시한다', () => {
  const trackingRef = `refs/remotes/origin/${branch}`;
  const baseSha = git(local, 'rev-parse', trackingRef);
  git(origin, 'update-ref', '-d', branchRef);

  const { headSha, result, publication, htmlUrl } = reviewLocalCommit(baseSha);

  expect(result.status, result.stderr).toBe(0);
  expect(JSON.parse(result.stdout)).toEqual([
    { commitSha: headSha, body: overallComment, htmlUrl },
  ]);
  expect(git(origin, 'rev-parse', branchRef)).toBe(headSha);
  expectPublishedReview(publication, headSha);
});

test('CLI가 푸시한 뒤 댓글 인증을 찾지 못하면 푸시 완료와 게시 오류를 알린다', () => {
  const baseSha = git(origin, 'rev-parse', branchRef);

  const { headSha, result, publication } = reviewLocalCommit(baseSha, { hasGitHubToken: false });

  expect(result.status).toBe(1);
  expect(result.stderr).toContain('푸시 완료.');
  expect(result.stderr).toContain('GITHUB_TOKEN');
  expect(git(origin, 'rev-parse', branchRef)).toBe(headSha);
  expect(existsSync(publication)).toBe(false);
});

test('CLI에서 푸시가 거절되면 댓글 게시 인증을 확인하지 않는다', () => {
  const baseSha = git(origin, 'rev-parse', branchRef);
  const hooks = join(origin, 'hooks');
  const rejection = 'Fixture rejected this push';
  mkdirSync(hooks);
  writeFileSync(join(hooks, 'pre-receive'), `#!/bin/sh\necho "${rejection}" >&2\nexit 1\n`, {
    mode: 0o755,
  });

  const { result, publication } = reviewLocalCommit(baseSha);

  expect(result.status).toBe(1);
  expect(result.stderr).toContain(rejection);
  expect(git(origin, 'rev-parse', branchRef)).toBe(baseSha);
  expect(existsSync(ghInvocation)).toBe(false);
  expect(existsSync(publication)).toBe(false);
});

test('리뷰 중 동일한 커밋으로 원격 브랜치가 복원되면 댓글을 중복 게시하지 않는다', () => {
  const baseSha = git(local, 'rev-parse', `refs/remotes/origin/${branch}`);
  git(origin, 'update-ref', '-d', branchRef);

  const { headSha, result, publication, prompt } = reviewLocalCommit(baseSha, {
    publishSameHeadConcurrently: true,
  });

  expect(result.status, result.stderr).toBe(0);
  expect(result.stderr).toContain('댓글 게시를 생략');
  expect(JSON.parse(result.stdout)).toEqual([]);
  expect(git(origin, 'rev-parse', branchRef)).toBe(headSha);
  expect(existsSync(prompt)).toBe(true);
  expect(existsSync(ghInvocation)).toBe(false);
  expect(existsSync(publication)).toBe(false);
});

test('삭제됐던 원격 브랜치가 리뷰 도중 다시 생기면 덮어쓰지 않는다', () => {
  const baseSha = git(local, 'rev-parse', `refs/remotes/origin/${branch}`);
  commitFrontend(local, 'Reviewed frontend change', 2);
  git(origin, 'update-ref', '-d', branchRef);
  const scope = getReviewScope(local);
  expect(scope.originBranchExists).toBe(false);

  git(origin, 'update-ref', branchRef, baseSha);

  expect(() => pushReviewScope(local, scope)).toThrow();
  expect(git(origin, 'rev-parse', branchRef)).toBe(baseSha);
});

test('첫 리뷰는 상위 브랜치의 변경을 제외하고 새 브랜치의 전체 이력을 푸시한다', () => {
  const parent = 'feature/a';
  const child = 'feature/b';
  const parentFile = 'frontend/parent-only.ts';
  git(local, 'branch', 'fe-develop');
  git(local, 'switch', '-c', parent, 'fe-develop');
  writeFileSync(join(local, parentFile), 'export const parentOnly = true;\n');
  git(local, 'add', '--', parentFile);
  const baseSha = commit(local, 'Parent feature change');
  git(local, 'switch', '-c', child);

  const { headSha, result, publication, prompt, htmlUrl } = reviewLocalCommit(baseSha);

  expect(result.status, result.stderr).toBe(0);
  expect(readFileSync(prompt, 'utf8')).not.toContain(parentFile);
  expect(JSON.parse(result.stdout)).toEqual([
    { commitSha: headSha, body: overallComment, htmlUrl },
  ]);
  expect(git(origin, 'rev-parse', `refs/heads/${child}`)).toBe(headSha);
  expect(git(origin, 'rev-parse', `refs/heads/${child}^`)).toBe(baseSha);
  expect(git(origin, 'for-each-ref', '--format=%(refname)', `refs/heads/${parent}`)).toBe('');
  expectPublishedReview(publication, headSha);
});

test('리뷰할 새 커밋이 없어도 삭제된 원격 브랜치를 복원한다', () => {
  const headSha = git(local, 'rev-parse', 'HEAD');
  git(origin, 'update-ref', '-d', branchRef);
  const scope = getReviewScope(local);
  expect(scope).toMatchObject({ baseSha: headSha, headSha, originBranchExists: false });

  pushReviewScope(local, scope);

  expect(git(origin, 'rev-parse', branchRef)).toBe(headSha);
});
