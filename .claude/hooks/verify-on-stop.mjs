#!/usr/bin/env node
// Stop 훅: 코드 변경이 남아 있으면 `npm run verify`를 실행한다.
// 실패하면 한 번은 종료를 막고 출력을 에이전트에 되돌린다.
// 다시 시도한 뒤에도 실패하면 무한 반복을 피하려고 종료를 허용하되 사용자에게 알린다.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();

let input = {};
try {
  input = JSON.parse(readFileSync(0, 'utf8'));
} catch {
  // 입력이 없으면 기본값으로 진행
}

const status = spawnSync('git', ['status', '--porcelain'], { cwd: root, encoding: 'utf8' });
if (status.status !== 0) process.exit(0);

// 문서만 바뀐 경우는 건너뛴다
const codeChanged = status.stdout
  .split('\n')
  .map((line) => line.slice(3).trim())
  .some((file) => /\.(ts|tsx|mts|mjs|css)$/.test(file) || /^(package(-lock)?\.json|tsconfig\.json)$/.test(file));
if (!codeChanged) process.exit(0);

const verify = spawnSync('npm', ['run', 'verify'], { cwd: root, encoding: 'utf8' });
if (verify.status === 0) process.exit(0);

const tail = `${verify.stdout}${verify.stderr}`.split('\n').slice(-60).join('\n');

if (input.stop_hook_active) {
  console.log(
    JSON.stringify({
      systemMessage: '`npm run verify`가 여전히 실패합니다. 변경 사항이 검증되지 않은 상태입니다.',
    }),
  );
  process.exit(0);
}

console.error(`\`npm run verify\`가 실패했습니다. 원인을 고치거나, 고칠 수 없으면 실패 사실을 그대로 보고하세요.\n${tail}`);
process.exit(2);
