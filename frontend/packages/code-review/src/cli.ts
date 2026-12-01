import process from 'node:process';

import { reviewCode } from './code-review.ts';
import { pushReviewScope } from './push-review.ts';
import prepareReviewPublication from './review-publication.ts';
import { prepareReviewComments } from './review-result.ts';
import { getCurrentBranch, getRepositoryRoot, getReviewScope } from './review-scope.ts';

function reportProgress(message: string) {
  process.stderr.write(`[code-review] ${message}\n`);
}

async function runWithProgress<T>(message: string, run: () => Promise<T>) {
  reportProgress(message);
  const startedAt = performance.now();
  const timer = setInterval(() => {
    const elapsedSeconds = Math.round((performance.now() - startedAt) / 1000);
    reportProgress(`${message} (${elapsedSeconds}초 경과)`);
  }, 10_000);
  try {
    return await run();
  } finally {
    clearInterval(timer);
  }
}

let pushCompleted = false;
try {
  reportProgress('리뷰 범위 확인 중 (git fetch)');
  const repository = getRepositoryRoot(process.cwd());
  const branch = getCurrentBranch(repository);
  const scope = getReviewScope(repository, branch);
  if (scope.baseInference) {
    const reason = {
      'unique-candidate': '다른 브랜치와의 공통 조상 후보가 하나여서',
      'no-candidate': '범위를 좁힐 후보가 없어 fe-develop과의 공통 조상인',
      'ambiguous-candidates': '출발점이 모호해 fe-develop과의 공통 조상인',
    }[scope.baseInference];
    reportProgress(`${reason} ${scope.baseSha.slice(0, 7)}부터 리뷰합니다.`);
  } else if (!scope.originBranchExists) {
    reportProgress(
      `원격 브랜치가 없어 로컬에 저장된 커밋 ${scope.baseSha.slice(0, 7)}으로 리뷰 범위를 정했습니다.`,
    );
  }
  const reviewMessage = scope.diff.trim()
    ? 'Codex로 코드 리뷰 중'
    : '프런트엔드 변경 없음. Codex 리뷰 생략';
  const review = await runWithProgress(reviewMessage, () => reviewCode(repository, scope));
  reportProgress('리뷰 결과 검증 중');
  const comments = prepareReviewComments(repository, scope, review);
  const publication = await prepareReviewPublication(repository, comments);
  reportProgress('Git 푸시 단계');
  pushCompleted = pushReviewScope(repository, scope, branch);
  if (publication && !pushCompleted) {
    reportProgress('원격 브랜치에 리뷰한 커밋이 이미 있어 댓글 게시를 생략합니다.');
  }
  const published =
    pushCompleted && publication
      ? await runWithProgress(`GitHub에 댓글 ${comments.length}개 기록 중`, () =>
          publication.publish(),
        )
      : [];
  reportProgress('리뷰 작업 완료');
  process.stdout.write(`${JSON.stringify(published, null, 2)}\n`);
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  const prefix = pushCompleted ? '푸시 완료. ' : '';
  process.stderr.write(`${prefix}${message}\n`);
  process.exitCode = 1;
}
