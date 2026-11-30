import process from 'node:process';

import { reviewCode } from './code-review.ts';
import { pushReviewScope } from './push-review.ts';
import { getGitHubCommitsUrl, publishReviewComments } from './review-publication.ts';
import { prepareReviewComments } from './review-result.ts';
import { getCurrentBranch, getRepositoryRoot, getReviewScope, git } from './review-scope.ts';

function getPublicationConfig(repository: string) {
  const token = process.env.GITHUB_TOKEN?.trim();
  if (!token) {
    throw new Error('GitHub 리뷰 댓글을 기록하려면 GITHUB_TOKEN을 설정해야 합니다.');
  }

  const originUrl = git(repository, 'remote', 'get-url', '--push', 'origin').trim();
  getGitHubCommitsUrl(originUrl);
  return { originUrl, token };
}

let pushCompleted = false;
try {
  const repository = getRepositoryRoot(process.cwd());
  const branch = getCurrentBranch(repository);
  const scope = getReviewScope(repository, branch);
  const review = reviewCode(repository, scope);
  const comments = prepareReviewComments(repository, scope, review);
  const publication = comments.length > 0 ? getPublicationConfig(repository) : null;
  pushReviewScope(repository, scope, branch);
  pushCompleted = true;
  if (publication) {
    await publishReviewComments(publication.originUrl, comments, publication.token);
  }
  process.stdout.write(`${JSON.stringify(comments, null, 2)}\n`);
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  const prefix = pushCompleted ? '푸시 완료. ' : '';
  process.stderr.write(`${prefix}${message}\n`);
  process.exitCode = 1;
}
