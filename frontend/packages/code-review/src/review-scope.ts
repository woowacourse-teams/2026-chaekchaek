import { execFileSync } from 'node:child_process';

export type ReviewScope = {
  baseSha: string;
  headSha: string;
  diff: string;
};

export const standardDiffOptions = [
  '--no-color',
  '--no-ext-diff',
  '--no-textconv',
  '--src-prefix=a/',
  '--dst-prefix=b/',
] as const;

export function git(cwd: string, ...args: string[]) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: Infinity, stdio: 'pipe' });
}

function fetchOriginBranch(repository: string, localRef: string, originRef: string) {
  try {
    git(
      repository,
      'fetch',
      '--no-tags',
      '--no-recurse-submodules',
      '--refmap=',
      '--',
      'origin',
      `+${localRef}:${originRef}`,
    );
    return true;
  } catch (error) {
    const matchingRefs = git(repository, 'ls-remote', '--heads', '--', 'origin', localRef);
    if (matchingRefs.split('\n').some((line) => line.endsWith(`\t${localRef}`))) {
      throw error;
    }
    return false;
  }
}

export function tracksOriginBranch(repository: string, localRef: string) {
  const format = '%(upstream:remotename)%00%(upstream:remoteref)';
  const upstream = git(repository, 'for-each-ref', `--format=${format}`, '--', localRef).trimEnd();
  return upstream === `origin\0${localRef}`;
}

function configureOriginTracking(repository: string, branch: string, localRef: string) {
  if (tracksOriginBranch(repository, localRef)) return;

  git(repository, 'config', '--local', '--replace-all', `branch.${branch}.remote`, 'origin');
  git(repository, 'config', '--local', '--replace-all', `branch.${branch}.merge`, localRef);
}

export function getRepositoryRoot(cwd: string) {
  return git(cwd, 'rev-parse', '--show-toplevel').replace(/\r?\n$/, '');
}

export function getCurrentBranch(repository: string) {
  const branch = git(repository, 'branch', '--show-current').trim();
  if (!branch) {
    throw new Error('현재 체크아웃된 로컬 브랜치를 확인할 수 없습니다.');
  }

  return branch;
}

export function assertFastForward(repository: string, baseSha: string, headSha: string) {
  try {
    git(repository, '--no-replace-objects', 'merge-base', '--is-ancestor', baseSha, headSha);
  } catch (error) {
    if (error instanceof Error && 'status' in error && error.status === 1) {
      throw new Error(
        '원격 브랜치가 앞서거나 로컬 브랜치와 이력이 갈라져 리뷰 범위를 특정할 수 없습니다.',
      );
    }
    throw error;
  }
}

export function getReviewScope(cwd: string, branch = getCurrentBranch(cwd)): ReviewScope {
  const repository = getRepositoryRoot(cwd);
  const localRef = `refs/heads/${branch}`;
  const headSha = git(repository, 'rev-parse', '--verify', localRef).trim();
  const originRef = `refs/remotes/origin/${branch}`;

  git(repository, 'remote', 'get-url', 'origin');
  const originBranchExists = fetchOriginBranch(repository, localRef, originRef);
  configureOriginTracking(repository, branch, localRef);
  if (!originBranchExists) {
    throw new Error(`origin/${branch} 브랜치가 아직 없어 리뷰 범위를 특정할 수 없습니다.`);
  }

  const baseSha = git(repository, 'rev-parse', '--verify', originRef).trim();
  assertFastForward(repository, baseSha, headSha);

  const diff = git(repository, 'diff', ...standardDiffOptions, baseSha, headSha, '--', 'frontend/');
  return { baseSha, headSha, diff };
}
