import { readFileSync } from 'node:fs';
import { env } from 'node:process';
import { parseEnv } from 'node:util';

import type { GitHubCommitComment } from './review-result.ts';
import { git } from './review-scope.ts';

function readGitHubToken() {
  const configuredToken = env.GITHUB_TOKEN?.trim();
  if (configuredToken) return configuredToken;

  try {
    const config = readFileSync(new URL('../.env', import.meta.url), 'utf8');
    return parseEnv(config).GITHUB_TOKEN?.trim();
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return undefined;
    throw error;
  }
}

function getGitHubCommitsUrl(originUrl: string) {
  const url = URL.parse(originUrl.replace(/^git@github\.com:/i, 'ssh://git@github.com/'));
  const path = url?.pathname.replace(/\/$/, '').replace(/\.git$/i, '');
  if (
    !url ||
    url.hostname.toLowerCase() !== 'github.com' ||
    (url.protocol !== 'https:' && url.protocol !== 'ssh:') ||
    !path ||
    !/^\/[a-z0-9-]+\/[a-z0-9_.-]+$/i.test(path)
  ) {
    throw new Error('리뷰를 기록하려면 origin의 푸시 URL이 GitHub 저장소를 가리켜야 합니다.');
  }

  return `https://api.github.com/repos${path}/commits`;
}

async function postCommitComment(commitsUrl: string, comment: GitHubCommitComment, token: string) {
  const { commitSha, body, path, position } = comment;
  const response = await fetch(`${commitsUrl}/${encodeURIComponent(commitSha)}/comments`, {
    method: 'POST',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'X-GitHub-Api-Version': '2026-03-10',
    },
    body: JSON.stringify({ body, path, position }),
  });
  await response.body?.cancel().catch(() => undefined);

  if (response.status !== 201) {
    throw new Error(`GitHub가 댓글 기록을 거절했습니다 (HTTP ${response.status}).`);
  }
}

async function publishReviewComments(
  commitsUrl: string,
  comments: readonly GitHubCommitComment[],
  token: string,
) {
  let publishedCount = 0;

  // eslint-disable-next-line no-restricted-syntax -- Post in order and stop at the first failure.
  for (const comment of comments) {
    try {
      // eslint-disable-next-line no-await-in-loop -- Wait for confirmation before posting the next comment.
      await postCommitComment(commitsUrl, comment, token);
      publishedCount += 1;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(
        `GitHub 리뷰 댓글 ${publishedCount}/${comments.length}개 기록 완료. ${comment.commitSha} 댓글 기록 실패 (${message})`,
        { cause: error },
      );
    }
  }
}

export default function prepareReviewPublication(
  repository: string,
  comments: readonly GitHubCommitComment[],
) {
  if (comments.length === 0) return null;

  const token = readGitHubToken();
  if (!token) {
    throw new Error(
      'GitHub 리뷰 댓글을 기록하려면 code-review의 .env 또는 환경 변수에 GITHUB_TOKEN을 설정해야 합니다.',
    );
  }

  const originUrl = git(repository, 'remote', 'get-url', '--push', 'origin').trim();
  const commitsUrl = getGitHubCommitsUrl(originUrl);
  return { publish: () => publishReviewComments(commitsUrl, comments, token) };
}
