import process from 'node:process';

import { getReviewScope } from './review-scope.ts';

try {
  const { diff } = getReviewScope(process.cwd());
  process.stdout.write(diff);
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
}
