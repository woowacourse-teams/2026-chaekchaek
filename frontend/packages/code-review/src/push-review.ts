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

  if (originBranchExists && headSha === baseSha) return false;

  assertFastForward(repository, baseSha, headSha);
  // An empty lease allows creation only while the reviewed branch is still absent.
  const expectedRemoteSha = originBranchExists ? baseSha : '';
  const output = git(
    repository,
    'push',
    '--porcelain',
    '--no-mirror',
    '--no-follow-tags',
    '--recurse-submodules=no',
    `--force-with-lease=${branchRef}:${expectedRemoteSha}`,
    '--',
    'origin',
    `${headSha}:${branchRef}`,
  );
  const target = output
    .split('\n')
    .map((row) => row.split('\t'))
    .find(([, refspec]) => refspec?.endsWith(`:${branchRef}`));
  const status = target?.[0];
  // Porcelain flags distinguish an up-to-date ref, a fast-forward, and a new ref.
  if (status === '=') return false;
  if (status === (originBranchExists ? ' ' : '*')) return true;

  throw new Error(`Git 푸시 결과에서 ${branchRef}의 생성 또는 갱신 상태를 확인할 수 없습니다.`);
}
