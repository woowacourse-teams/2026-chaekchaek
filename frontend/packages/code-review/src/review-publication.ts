import { execFile, type ExecFileOptions } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { env } from 'node:process';
import { parseEnv } from 'node:util';

import type { GitHubCommitComment } from './review-result.ts';
import { git } from './review-scope.ts';

type SendComment = (endpoint: string, body: string) => Promise<string | undefined>;
type PublishedComment = GitHubCommitComment & { htmlUrl?: string };

const apiVersion = '2026-03-10';
const accept = 'application/vnd.github+json';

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

function getGitHubCommitsPath(originUrl: string) {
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

  return `repos${path}/commits`;
}

function runGitHubCli(args: string[], options: ExecFileOptions, body?: string) {
  return new Promise<string>((resolve, reject) => {
    let inputError: Error | undefined;
    const child = execFile('gh', args, { ...options, encoding: 'utf8' }, (error, stdout) => {
      const failure = error ?? inputError;
      if (failure) reject(failure);
      else resolve(stdout);
    });
    child.stdin?.once('error', (error) => {
      inputError = error;
    });
    child.stdin?.end(body);
  });
}

function readCommentUrl(value: unknown) {
  if (typeof value !== 'string') return undefined;

  const url = URL.parse(value.trim());
  return url?.origin === 'https://github.com' ? url.href : undefined;
}

async function postWithToken(endpoint: string, body: string, token: string) {
  const response = await fetch(`https://api.github.com/${endpoint}`, {
    method: 'POST',
    headers: {
      Accept: accept,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'X-GitHub-Api-Version': apiVersion,
    },
    body,
  });
  if (response.status !== 201) {
    await response.body?.cancel().catch(() => undefined);
    throw new Error(`GitHub가 댓글 기록을 거절했습니다 (HTTP ${response.status}).`);
  }

  const comment = (await response.json().catch(() => null)) as { html_url?: unknown } | null;
  return readCommentUrl(comment?.html_url);
}

async function getCommentSender(repository: string): Promise<SendComment> {
  const options = {
    cwd: repository,
    env: {
      ...env,
      GH_TOKEN: undefined,
      GITHUB_TOKEN: undefined,
      GH_PROMPT_DISABLED: '1',
    },
  };
  const loggedIn = await runGitHubCli(['auth', 'status', '--hostname', 'github.com', '--active'], {
    ...options,
    timeout: 10_000,
  }).then(
    () => true,
    () => false,
  );

  if (loggedIn) {
    return async (endpoint, body) => {
      const htmlUrl = await runGitHubCli(
        [
          'api',
          '--hostname',
          'github.com',
          '--method',
          'POST',
          '--header',
          `Accept: ${accept}`,
          '--header',
          'Content-Type: application/json',
          '--header',
          `X-GitHub-Api-Version: ${apiVersion}`,
          '--input',
          '-',
          '--jq',
          '.html_url',
          endpoint,
        ],
        options,
        body,
      );
      return readCommentUrl(htmlUrl);
    };
  }

  const token = readGitHubToken();
  if (!token) {
    throw new Error(
      'GitHub 리뷰 댓글을 기록하려면 gh auth login을 실행하거나 code-review의 .env 또는 환경 변수에 GITHUB_TOKEN을 설정해야 합니다.',
    );
  }
  return (endpoint, body) => postWithToken(endpoint, body, token);
}

async function publishReviewComments(
  commitsPath: string,
  comments: readonly GitHubCommitComment[],
  send: SendComment,
) {
  const published: PublishedComment[] = [];

  // eslint-disable-next-line no-restricted-syntax -- Post in order and stop at the first failure.
  for (const comment of comments) {
    const { commitSha, body, path, position } = comment;
    const endpoint = `${commitsPath}/${encodeURIComponent(commitSha)}/comments`;
    try {
      // eslint-disable-next-line no-await-in-loop -- Wait for confirmation before posting the next comment.
      const htmlUrl = await send(endpoint, JSON.stringify({ body, path, position }));
      published.push(htmlUrl ? { ...comment, htmlUrl } : comment);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(
        `GitHub 리뷰 댓글 ${published.length}/${comments.length}개 기록 완료. ${commitSha} 댓글 기록 실패 (${message})`,
        { cause: error },
      );
    }
  }
  return published;
}

export default async function prepareReviewPublication(
  repository: string,
  comments: readonly GitHubCommitComment[],
) {
  if (comments.length === 0) return null;

  const send = await getCommentSender(repository);
  const originUrl = git(repository, 'remote', 'get-url', '--push', 'origin').trim();
  const commitsPath = getGitHubCommitsPath(originUrl);
  return { publish: () => publishReviewComments(commitsPath, comments, send) };
}
