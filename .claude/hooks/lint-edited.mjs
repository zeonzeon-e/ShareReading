#!/usr/bin/env node
// PostToolUse(Edit|Write) 훅: 방금 고친 파일에 ESLint를 실행한다.
// 위반이 있으면 종료 코드 2로 내용을 에이전트에 되돌려 바로 고치게 한다.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();

let input;
try {
  input = JSON.parse(readFileSync(0, 'utf8'));
} catch {
  process.exit(0);
}

const file = input?.tool_input?.file_path;
if (!file || !/\.(ts|tsx|mts|mjs)$/.test(file) || !existsSync(file)) process.exit(0);

const relative = path.relative(root, file);
if (relative.startsWith('..') || relative.startsWith('node_modules') || relative.startsWith('.next')) {
  process.exit(0);
}

const result = spawnSync('npx', ['--no-install', 'eslint', '--no-warn-ignored', relative], {
  cwd: root,
  encoding: 'utf8',
});

if (result.status === 0 || result.status === null) process.exit(0);

console.error(`ESLint 위반 (${relative}). 고친 뒤 계속하세요.\n${result.stdout}${result.stderr}`);
process.exit(2);
