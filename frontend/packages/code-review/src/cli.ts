import process from 'node:process';

import { reviewCode } from './code-review.ts';
import { getRepositoryRoot, getReviewScope } from './review-scope.ts';

try {
  const cwd = process.cwd();
  const scope = getReviewScope(cwd);
  const review = reviewCode(getRepositoryRoot(cwd), scope);
  process.stdout.write(`${JSON.stringify(review, null, 2)}\n`);
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
}
