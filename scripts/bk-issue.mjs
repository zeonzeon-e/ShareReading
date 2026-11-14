#!/usr/bin/env node
// 백로그 작업(BK-xx)의 GitHub 이슈를 읽고 진행 상황을 곧바로 갱신한다.
// 대상 저장소와 이슈 번호는 docs/backlog/issues.json에서 읽는다. 이슈를 닫지는 않는다.
//
//   npm run bk -- list
//   npm run bk -- show BK-12
//   npm run bk -- start BK-12
//   npm run bk -- check BK-12 3        (show가 보여 주는 체크박스 번호)
//   npm run bk -- uncheck BK-12 3
//   npm run bk -- note BK-12 "내용"
//   npm run bk -- done BK-12 "검증 결과 요약"
//
// --dry-run을 붙이면 GitHub에 쓰지 않고 무엇을 할지만 출력한다.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const backlog = JSON.parse(readFileSync(path.join(root, 'docs/backlog/issues.json'), 'utf8'));
const repo = backlog.repository;

const LABEL_IN_PROGRESS = 'in-progress';
const LABEL_LOCAL_DONE = 'local-done';
const LABELS = {
  [LABEL_IN_PROGRESS]: { color: 'fbca04', description: '로컬에서 작업 중' },
  [LABEL_LOCAL_DONE]: { color: '0e8a16', description: '로컬 브랜치에서 완료, main 병합 전' },
};

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const [command, id, ...rest] = args.filter((arg) => arg !== '--dry-run');

function fail(message) {
  console.error(message);
  process.exit(1);
}

function gh(ghArgs, input) {
  return execFileSync('gh', ghArgs, {
    cwd: root,
    encoding: 'utf8',
    input,
    stdio: ['pipe', 'pipe', 'inherit'],
  });
}

// GitHub에 쓰는 호출. --dry-run이면 출력만 한다.
function write(description, ghArgs, input) {
  if (dryRun) {
    console.log(`[dry-run] ${description}\n  gh ${ghArgs.join(' ')}`);
    if (input) console.log(input.replace(/^/gm, '  | '));
    return;
  }
  gh(ghArgs, input);
  console.log(description);
}

function findIssue(bkId) {
  if (!bkId) fail('BK ID가 필요합니다. 예: npm run bk -- show BK-12');
  const issue = backlog.issues.find((item) => item.id === bkId.toUpperCase());
  if (!issue) fail(`${bkId}를 docs/backlog/issues.json에서 찾을 수 없습니다.`);
  if (!issue.githubNumber) fail(`${issue.id}에 githubNumber가 없습니다. issues.json을 확인하세요.`);
  return issue;
}

function fetchIssue(number) {
  return JSON.parse(
    gh(['issue', 'view', String(number), '-R', repo, '--json', 'number,title,state,labels,body,url']),
  );
}

function fetchAll() {
  const list = JSON.parse(
    gh(['issue', 'list', '-R', repo, '--state', 'all', '--limit', '200', '--json', 'number,state,labels']),
  );
  return new Map(list.map((item) => [item.number, item]));
}

function statusOf(remote) {
  if (!remote) return '알 수 없음';
  const labels = remote.labels.map((label) => label.name);
  if (remote.state === 'CLOSED') return '완료(닫힘)';
  if (labels.includes(LABEL_LOCAL_DONE)) return '로컬 완료';
  if (labels.includes(LABEL_IN_PROGRESS)) return '진행 중';
  return '대기';
}

const isDone = (status) => status.startsWith('완료') || status === '로컬 완료';

function checkboxes(body) {
  const items = [];
  const pattern = /^(\s*- \[)([ xX])(\] )(.*)$/gm;
  let match;
  while ((match = pattern.exec(body)) !== null) {
    items.push({ index: match.index, prefix: match[1], checked: match[2] !== ' ', text: match[4] });
  }
  return items;
}

// 없는 라벨을 --remove-label에 넘기면 gh가 실패하므로 두 라벨을 항상 함께 준비한다
function ensureLabels() {
  for (const [name, { color, description }] of Object.entries(LABELS)) {
    write(`라벨 준비: ${name}`, [
      'label', 'create', name, '-R', repo, '--color', color, '--description', description, '--force',
    ]);
  }
}

function git(gitArgs) {
  try {
    return execFileSync('git', gitArgs, { cwd: root, encoding: 'utf8' }).trim();
  } catch {
    return '';
  }
}

function comment(issue, body) {
  write(`#${issue.githubNumber}에 댓글 작성`, [
    'issue', 'comment', String(issue.githubNumber), '-R', repo, '--body-file', '-',
  ], body);
}

const commands = {
  list() {
    const remote = fetchAll();
    for (const issue of backlog.issues) {
      const status = statusOf(remote.get(issue.githubNumber));
      console.log(`${issue.id}  #${String(issue.githubNumber).padEnd(3)} ${issue.priority}  ${status.padEnd(8)} ${issue.title}`);
    }
  },

  show() {
    const issue = findIssue(id);
    const remote = fetchIssue(issue.githubNumber);
    const all = fetchAll();
    const byId = new Map(backlog.issues.map((item) => [item.id, item]));

    console.log(`${issue.id}  #${remote.number}  ${remote.title}`);
    console.log(`${remote.url}`);
    console.log(`상태: ${statusOf(remote)} | 우선순위: ${issue.priority} | 단계: ${issue.phase} | 기능: ${issue.featureId} ${issue.featureName}`);

    console.log('\n선행 작업:');
    if (issue.dependsOn.length === 0) console.log('  없음');
    let blocked = false;
    for (const depId of issue.dependsOn) {
      const dep = byId.get(depId);
      const status = statusOf(dep && all.get(dep.githubNumber));
      if (!isDone(status)) blocked = true;
      console.log(`  ${isDone(status) ? '✓' : '✗'} ${depId} #${dep?.githubNumber ?? '?'} ${status} — ${dep?.title ?? ''}`);
    }
    if (blocked) console.log('  → 끝나지 않은 선행 작업이 있습니다. 시작하기 전에 사람에게 확인하세요.');

    console.log('\n체크박스 (check/uncheck에 쓰는 번호):');
    checkboxes(remote.body).forEach((item, position) => {
      console.log(`  ${String(position + 1).padStart(2)}. [${item.checked ? 'x' : ' '}] ${item.text}`);
    });

    console.log('\n--- 이슈 본문 ---\n');
    console.log(remote.body);
  },

  start() {
    const issue = findIssue(id);
    const branch = git(['branch', '--show-current']) || '(분리된 HEAD)';
    ensureLabels();
    write(`#${issue.githubNumber}에 ${LABEL_IN_PROGRESS} 라벨 추가`, [
      'issue', 'edit', String(issue.githubNumber), '-R', repo,
      '--add-label', LABEL_IN_PROGRESS, '--remove-label', LABEL_LOCAL_DONE,
    ]);
    comment(issue, `🚧 ${issue.id} 작업을 시작합니다.\n\n- 로컬 브랜치: \`${branch}\`\n- 원격에는 아직 올리지 않습니다.`);
  },

  check() {
    toggle(true);
  },

  uncheck() {
    toggle(false);
  },

  note() {
    const issue = findIssue(id);
    const text = rest.join(' ').trim();
    if (!text) fail('댓글 내용이 필요합니다. 예: npm run bk -- note BK-12 "검색 API 계약 초안 작성"');
    comment(issue, text);
  },

  done() {
    const issue = findIssue(id);
    const remote = fetchIssue(issue.githubNumber);
    const open = checkboxes(remote.body).filter((item) => !item.checked);
    if (open.length > 0) {
      fail(`완료되지 않은 체크박스가 ${open.length}개 있습니다. 먼저 check하거나, 남기는 이유를 note로 적으세요:\n${open.map((item) => `  - ${item.text}`).join('\n')}`);
    }
    const branch = git(['branch', '--show-current']) || '(분리된 HEAD)';
    const head = git(['rev-parse', '--short', 'HEAD']);
    const summary = rest.join(' ').trim();
    ensureLabels();
    write(`#${issue.githubNumber} 라벨을 ${LABEL_LOCAL_DONE}으로 교체`, [
      'issue', 'edit', String(issue.githubNumber), '-R', repo,
      '--add-label', LABEL_LOCAL_DONE, '--remove-label', LABEL_IN_PROGRESS,
    ]);
    comment(issue, [
      `✅ ${issue.id} 로컬 작업을 마쳤습니다.`,
      '',
      `- 로컬 브랜치: \`${branch}\` (마지막 커밋 \`${head}\`)`,
      summary ? `- 검증: ${summary}` : '- 검증: (요약 없음)',
      '- 아직 원격에 올리지 않았습니다. 이슈는 main 병합 뒤에 닫습니다.',
    ].join('\n'));
  },
};

function toggle(checked) {
  const issue = findIssue(id);
  const position = Number(rest[0]);
  const remote = fetchIssue(issue.githubNumber);
  const items = checkboxes(remote.body);
  if (!Number.isInteger(position) || position < 1 || position > items.length) {
    fail(`체크박스 번호는 1~${items.length} 사이여야 합니다. npm run bk -- show ${issue.id}로 번호를 확인하세요.`);
  }
  const item = items[position - 1];
  if (item.checked === checked) {
    console.log(`이미 ${checked ? '완료' : '미완료'} 상태입니다: ${item.text}`);
    return;
  }
  const markAt = item.index + item.prefix.length;
  const body = `${remote.body.slice(0, markAt)}${checked ? 'x' : ' '}${remote.body.slice(markAt + 1)}`;
  write(`#${issue.githubNumber} 체크박스 ${position} → [${checked ? 'x' : ' '}] ${item.text}`, [
    'issue', 'edit', String(issue.githubNumber), '-R', repo, '--body-file', '-',
  ], dryRun ? undefined : body);
}

if (!command || !commands[command]) {
  fail(`사용법: npm run bk -- <${Object.keys(commands).join('|')}> [BK-xx] [...] [--dry-run]`);
}
commands[command]();
