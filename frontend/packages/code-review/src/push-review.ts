import {
  assertFastForward,
  getCurrentBranch,
  git,
  tracksOriginBranch,
  type ReviewScope,
} from './review-scope.ts';

export type ReviewPushScope = Pick<ReviewScope, 'baseSha' | 'headSha'> & {
  originBranchExists?: boolean;
};

export function pushReviewScope(
  repository: string,
  { baseSha, headSha, originBranchExists = true }: ReviewPushScope,
  branch = getCurrentBranch(repository),
) {
  const branchRef = `refs/heads/${branch}`;
  if (!tracksOriginBranch(repository, branchRef)) {
    throw new Error(`푸시하려면 ${branch} 브랜치가 origin/${branch}를 추적해야 합니다.`);
  }

  if (originBranchExists && headSha === baseSha) return;

  assertFastForward(repository, baseSha, headSha);
  // An empty lease allows creation only while the reviewed branch is still absent.
  const expectedRemoteSha = originBranchExists ? baseSha : '';
  git(
    repository,
    'push',
    '--no-mirror',
    '--no-follow-tags',
    '--recurse-submodules=no',
    `--force-with-lease=${branchRef}:${expectedRemoteSha}`,
    '--',
    'origin',
    `${headSha}:${branchRef}`,
  );
}
