import process from 'node:process';

import { reviewCode } from './code-review.ts';
import { getCurrentBranch, getRepositoryRoot, getReviewScope } from './review-scope.ts';
import { prepareReviewComments } from './review-result.ts';
import { pushReviewScope } from './push-review.ts';

try {
  const repository = getRepositoryRoot(process.cwd());
  const branch = getCurrentBranch(repository);
  const scope = getReviewScope(repository, branch);
  const review = reviewCode(repository, scope);
  const comments = prepareReviewComments(repository, scope, review);
  pushReviewScope(repository, scope, branch);
  process.stdout.write(`${JSON.stringify(comments, null, 2)}\n`);
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
}
