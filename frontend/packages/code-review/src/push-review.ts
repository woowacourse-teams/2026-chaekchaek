import {
  assertFastForward,
  getCurrentBranch,
  git,
  tracksOriginBranch,
  type ReviewScope,
} from './review-scope.ts';

export type ReviewPushScope = Pick<ReviewScope, 'baseSha' | 'headSha'>;

export function pushReviewScope(
  repository: string,
  { baseSha, headSha }: ReviewPushScope,
  branch = getCurrentBranch(repository),
) {
  const branchRef = `refs/heads/${branch}`;
  if (!tracksOriginBranch(repository, branchRef)) {
    throw new Error(`푸시하려면 ${branch} 브랜치가 origin/${branch}를 추적해야 합니다.`);
  }

  if (headSha === baseSha) return;

  // A lease plus the ancestry check updates exactly the reviewed fast-forward range.
  assertFastForward(repository, baseSha, headSha);
  git(
    repository,
    'push',
    '--no-mirror',
    '--no-follow-tags',
    '--recurse-submodules=no',
    `--force-with-lease=${branchRef}:${baseSha}`,
    '--',
    'origin',
    `${headSha}:${branchRef}`,
  );
}
