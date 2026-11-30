import process from 'node:process';

import { reviewCode } from './code-review.ts';
import { pushReviewScope } from './push-review.ts';
import prepareReviewPublication from './review-publication.ts';
import { prepareReviewComments } from './review-result.ts';
import { getCurrentBranch, getRepositoryRoot, getReviewScope } from './review-scope.ts';

let pushCompleted = false;
try {
  const repository = getRepositoryRoot(process.cwd());
  const branch = getCurrentBranch(repository);
  const scope = getReviewScope(repository, branch);
  const review = reviewCode(repository, scope);
  const comments = prepareReviewComments(repository, scope, review);
  const publication = prepareReviewPublication(repository, comments);
  pushReviewScope(repository, scope, branch);
  pushCompleted = true;
  await publication?.publish();
  process.stdout.write(`${JSON.stringify(comments, null, 2)}\n`);
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  const prefix = pushCompleted ? '푸시 완료. ' : '';
  process.stderr.write(`${prefix}${message}\n`);
  process.exitCode = 1;
}
