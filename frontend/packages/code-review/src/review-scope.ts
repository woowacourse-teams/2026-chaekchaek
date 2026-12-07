import { execFileSync } from 'node:child_process';

export type ReviewScope = {
  baseSha: string;
  headSha: string;
  diff: string;
};

type BaseInference = 'unique-candidate' | 'no-candidate' | 'ambiguous-candidates';

type ReviewBase = {
  baseSha: string;
  baseInference?: BaseInference;
};

const developRef = 'refs/heads/fe-develop';
const originDevelopRef = 'refs/remotes/origin/fe-develop';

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
      '--no-prune',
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

function isGitExitOne(error: unknown) {
  return error instanceof Error && 'status' in error && error.status === 1;
}

export function assertFastForward(repository: string, baseSha: string, headSha: string) {
  try {
    git(repository, '--no-replace-objects', 'merge-base', '--is-ancestor', baseSha, headSha);
  } catch (error) {
    if (isGitExitOne(error)) {
      throw new Error(
        '원격 브랜치가 앞서거나 로컬 브랜치와 이력이 갈라져 리뷰 범위를 특정할 수 없습니다.',
      );
    }
    throw error;
  }
}

function resolveCommit(repository: string, ref: string) {
  try {
    return git(repository, 'rev-parse', '--verify', '--quiet', `${ref}^{commit}`).trim();
  } catch (error) {
    if (isGitExitOne(error)) return undefined;
    throw error;
  }
}

function findMergeBases(repository: string, headSha: string, otherSha: string) {
  try {
    return git(repository, '--no-replace-objects', 'merge-base', '--all', headSha, otherSha)
      .trim()
      .split('\n');
  } catch (error) {
    if (isGitExitOne(error)) return [];
    throw error;
  }
}

function resolveDevelopCommit(repository: string, localRef: string) {
  if (localRef === developRef) return undefined;

  if (fetchOriginBranch(repository, developRef, originDevelopRef)) {
    return resolveCommit(repository, originDevelopRef);
  }

  return resolveCommit(repository, developRef) ?? resolveCommit(repository, originDevelopRef);
}

function conflictsWithBranchCreation(repository: string, localRef: string, candidate: string) {
  const reflog = git(repository, 'reflog', 'show', '--format=%H%x00%gs', localRef, '--');
  const entries = reflog
    .trimEnd()
    .split('\n')
    .map((entry) => entry.split('\0'));
  const copyEntry = entries.find(([, subject]) =>
    subject?.startsWith('Branch: copied refs/heads/'),
  );
  const [oldestSha, oldestSubject] = entries.at(-1) ?? [];
  const creationSha =
    copyEntry?.[0] ?? (oldestSubject?.startsWith('branch: Created from ') ? oldestSha : undefined);

  if (!creationSha || creationSha === candidate) return false;
  return !findMergeBases(repository, creationSha, candidate).includes(candidate);
}

function findReviewBaseCandidate(
  repository: string,
  localRef: string,
  originRef: string,
  headSha: string,
  developBase: string,
): { candidateSha?: string; baseInference: BaseInference } {
  if (developBase === headSha) return { baseInference: 'no-candidate' };

  const refs = git(
    repository,
    '--no-replace-objects',
    'for-each-ref',
    `--contains=${developBase}`,
    '--format=%(refname)%00%(objectname)%00%(symref)',
    '--',
    'refs/heads/',
    'refs/remotes/origin/',
  );
  const excluded = new Set([localRef, originRef, developRef, originDevelopRef]);
  const tips = new Set<string>();
  refs.split('\n').forEach((entry) => {
    const [ref, sha, symbolicRef] = entry.split('\0');
    if (ref && sha && !symbolicRef && !excluded.has(ref)) tips.add(sha);
  });

  const candidates = new Set<string>();
  const isAmbiguous = [...tips].some((tip) => {
    const [mergeBase, anotherMergeBase] = findMergeBases(repository, headSha, tip);
    if (anotherMergeBase) return true;
    if (mergeBase && mergeBase !== developBase) candidates.add(mergeBase);
    return candidates.size > 1 || candidates.has(headSha);
  });
  if (isAmbiguous) return { baseInference: 'ambiguous-candidates' };

  const [candidate] = candidates;
  if (!candidate) return { baseInference: 'no-candidate' };
  if (conflictsWithBranchCreation(repository, localRef, candidate)) {
    return { baseInference: 'ambiguous-candidates' };
  }
  return { candidateSha: candidate, baseInference: 'unique-candidate' };
}

export function getReviewScope(
  cwd: string,
  branch = getCurrentBranch(cwd),
): ReviewScope & ReviewBase & { originBranchExists: boolean } {
  const repository = getRepositoryRoot(cwd);
  const localRef = `refs/heads/${branch}`;
  const headSha = git(repository, 'rev-parse', '--verify', localRef).trim();
  const originRef = `refs/remotes/origin/${branch}`;

  git(repository, 'remote', 'get-url', 'origin');
  const originBranchExists = fetchOriginBranch(repository, localRef, originRef);
  configureOriginTracking(repository, branch, localRef);

  let base: ReviewBase;
  if (originBranchExists) {
    const fetchedSha = resolveCommit(repository, originRef);
    if (!fetchedSha) {
      throw new Error(`origin/${branch}의 커밋을 확인할 수 없어 리뷰 범위를 특정할 수 없습니다.`);
    }
    base = { baseSha: fetchedSha };
  } else {
    const savedTrackingSha = resolveCommit(repository, originRef);
    if (savedTrackingSha) {
      base = { baseSha: savedTrackingSha };
    } else {
      const developSha = resolveDevelopCommit(repository, localRef);
      const [developBase, anotherDevelopBase] = developSha
        ? findMergeBases(repository, headSha, developSha)
        : [];
      if (!developBase || anotherDevelopBase) {
        throw new Error(
          'fe-develop과의 공통 조상을 하나로 정할 수 없어 리뷰 범위를 특정할 수 없습니다.',
        );
      }

      const { candidateSha, baseInference } = findReviewBaseCandidate(
        repository,
        localRef,
        originRef,
        headSha,
        developBase,
      );
      if (candidateSha) {
        base = { baseSha: candidateSha, baseInference };
      } else {
        base = { baseSha: developBase, baseInference };
      }
    }
  }

  const { baseSha } = base;
  assertFastForward(repository, baseSha, headSha);

  const diff = git(repository, 'diff', ...standardDiffOptions, baseSha, headSha, '--', 'frontend/');
  return { ...base, headSha, diff, originBranchExists };
}
