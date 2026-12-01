import type { CodeReview } from './code-review.ts';
import { decodeGitPath, findDiffLine } from './review-patch.ts';
import { git, standardDiffOptions, type ReviewScope } from './review-scope.ts';

type Finding = CodeReview['inlineComments'][number];

export type GitHubCommitComment = { commitSha: string; body: string } & (
  | { path: string; line: number; position: number }
  | { path?: never; line?: never; position?: never }
);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonBlank(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isFrontendPath(value: string) {
  const [directory, ...segments] = value.split('/');
  return (
    directory === 'frontend' &&
    segments.length > 0 &&
    !value.includes('\0') &&
    segments.every((segment) => segment !== '' && segment !== '.' && segment !== '..')
  );
}

function isFinding(value: unknown): value is Finding {
  return (
    isRecord(value) &&
    Object.keys(value).length === 3 &&
    typeof value.path === 'string' &&
    isFrontendPath(value.path) &&
    typeof value.line === 'number' &&
    Number.isSafeInteger(value.line) &&
    value.line > 0 &&
    isNonBlank(value.body)
  );
}

function validateReview(review: unknown): CodeReview {
  if (
    !isRecord(review) ||
    Object.keys(review).length !== 2 ||
    !Array.isArray(review.inlineComments) ||
    (review.overallComment !== null && !isNonBlank(review.overallComment))
  ) {
    throw new Error('코드 리뷰 응답에 올바른 인라인 지적 배열과 전반 의견이 필요합니다.');
  }

  const findings: unknown[] = review.inlineComments;
  if (!findings.every(isFinding)) {
    throw new Error('인라인 지적에는 frontend 파일 경로, 양의 정수 줄 번호, 본문이 필요합니다.');
  }

  return { inlineComments: findings, overallComment: review.overallComment };
}

function locateFinding(repository: string, headSha: string, finding: Finding) {
  const blame = git(
    repository,
    '--literal-pathspecs',
    'blame',
    '--no-textconv',
    '--line-porcelain',
    '-L',
    `${finding.line},${finding.line}`,
    headSha,
    '--',
    finding.path,
  );
  const [header, ...details] = blame.split('\n');
  const [commitSha, originalLine] = header?.split(' ') ?? [];
  const filenamePrefix = 'filename ';
  const filename = details.find((detail) => detail.startsWith(filenamePrefix));

  if (!commitSha || !originalLine || !filename) {
    throw new Error(`${finding.path}:${finding.line}의 변경 커밋을 확인할 수 없습니다.`);
  }

  return {
    commitSha,
    line: Number(originalLine),
    path: decodeGitPath(filename.slice(filenamePrefix.length)),
  };
}

function prepareFindingComments(
  repository: string,
  scope: ReviewScope,
  findings: Finding[],
): GitHubCommitComment[] {
  if (findings.length === 0) return [];

  const reviewedCommits = new Set(
    git(repository, 'rev-list', `${scope.baseSha}..${scope.headSha}`, '--').trimEnd().split('\n'),
  );
  const patches = new Map<string, string>();

  return findings.map((finding) => {
    const location = `${finding.path}:${finding.line}`;
    const diffLine = findDiffLine(scope.diff, finding.path, finding.line);
    if (!diffLine) {
      throw new Error(`${location}은 프런트엔드 누적 diff에서 확인할 수 없습니다.`);
    }
    if (!diffLine.added) {
      return { commitSha: scope.headSha, body: `**관련 위치** \`${location}\`\n\n${finding.body}` };
    }

    const { commitSha, path, line } = locateFinding(repository, scope.headSha, finding);
    if (!reviewedCommits.has(commitSha) || !isFrontendPath(path)) {
      throw new Error(`${location}의 변경 커밋은 이번 프런트엔드 리뷰 범위에 포함되지 않습니다.`);
    }

    const patch =
      patches.get(commitSha) ??
      git(
        repository,
        'diff-tree',
        '--root',
        '--no-commit-id',
        '--diff-merges=first-parent',
        '-r',
        '-p',
        ...standardDiffOptions,
        '--unified=3',
        '--inter-hunk-context=0',
        '--find-renames',
        commitSha,
        '--',
      );
    patches.set(commitSha, patch);

    const commitLine = findDiffLine(patch, path, line);
    if (!commitLine?.added) {
      throw new Error(`${location}에 대응하는 변경 커밋 diff 위치를 확인할 수 없습니다.`);
    }

    return { commitSha, path, line, position: commitLine.position, body: finding.body };
  });
}

export function prepareReviewComments(
  repository: string,
  scope: ReviewScope,
  response: unknown,
): GitHubCommitComment[] {
  const review = validateReview(response);
  const comments = prepareFindingComments(repository, scope, review.inlineComments);

  if (review.overallComment !== null) {
    comments.push({ commitSha: scope.headSha, body: review.overallComment });
  }

  return comments;
}
