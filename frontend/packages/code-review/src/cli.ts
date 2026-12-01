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
  const reviewMessage = scope.diff.trim()
    ? 'Codex로 코드 리뷰 중'
    : '프런트엔드 변경 없음. Codex 리뷰 생략';
  const review = await runWithProgress(reviewMessage, () => reviewCode(repository, scope));
  reportProgress('리뷰 결과 검증 및 게시 준비 중');
  const comments = prepareReviewComments(repository, scope, review);
  const publication = prepareReviewPublication(repository, comments);
  reportProgress('Git 푸시 단계');
  pushReviewScope(repository, scope, branch);
  pushCompleted = true;
  if (publication) {
    await runWithProgress(`GitHub에 댓글 ${comments.length}개 기록 중`, () =>
      publication.publish(),
    );
  }
  reportProgress('리뷰 작업 완료');
  process.stdout.write(`${JSON.stringify(comments, null, 2)}\n`);
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  const prefix = pushCompleted ? '푸시 완료. ' : '';
  process.stderr.write(`${prefix}${message}\n`);
  process.exitCode = 1;
}
