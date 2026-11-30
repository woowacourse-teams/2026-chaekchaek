import process from 'node:process';

import { reviewCode } from './code-review.ts';
import { prepareReviewComments } from './review-result.ts';
import { getRepositoryRoot, getReviewScope } from './review-scope.ts';

try {
  const cwd = process.cwd();
  const scope = getReviewScope(cwd);
  const repository = getRepositoryRoot(cwd);
  const review = reviewCode(repository, scope);
  const comments = prepareReviewComments(repository, scope, review);
  process.stdout.write(`${JSON.stringify(comments, null, 2)}\n`);
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
}
