# ShareReading 에이전트 지침

지인 2~5명이 실물 책을 정해진 순서로 돌려 읽는 교환독서 PWA(책소풍)다.
현재는 화면 골격과 DB 상태 확인 API만 있고, 실제 기능은 백로그(BK-01~29)로 구현할 예정이다.

이 파일은 목차다. 자세한 내용은 가리키는 문서를 필요할 때 읽는다.

## 기술 스택

- Next.js 16 App Router, React 19, TypeScript(strict), Node.js 22 이상
- PostgreSQL 17 (`pg`), 로컬은 Docker Compose
- 배포는 Vercel + Supabase 예정 ([docs/DEPLOY.md](docs/DEPLOY.md))

## 명령

```bash
npm ci
cp .env.example .env
docker compose up -d --wait   # 로컬 DB
npm run dev

npm run verify                # lint → typecheck → test → build
npm run verify:full           # verify + E2E (로컬 DB와 .env 필요)
```

개별 명령은 `npm run lint|typecheck|test|build|test:e2e`다. `build`는 `--webpack` 고정이다.

## 완료 기준

- 작업을 끝냈다고 말하기 전에 `npm run verify`가 통과해야 한다. 화면이나 API 동작을 바꿨으면 `npm run verify:full`까지 통과시킨다.
- 동작을 바꾸면 테스트를 함께 추가하거나 고친다. 단위 테스트는 대상 파일 옆 `*.test.ts(x)`(Vitest), 사용자 흐름은 `e2e/*.spec.ts`(Playwright)에 둔다.
- 검증이 실패하면 실패한 채로 보고한다. 테스트를 지우거나 건너뛰게 만들어 통과시키지 않는다.

## 디렉터리 지도

```text
app/tabs/          하단 탭이 있는 화면 (홈, rooms, notifications, me)
app/login|onboarding|invite/   하단 탭 없는 단독 화면 (StandaloneLayout)
app/api/health/    DB 상태 확인 API
components/        공통 UI
lib/db.ts          PostgreSQL 연결 풀 (getPool)
docs/              백로그, 배포, 설계 문서 (색인: docs/README.md)
```

`@/`는 프로젝트 루트다. 화면별 경로는 [README.md](README.md)의 "디렉터리 구조"에 있다.

## 규칙

- DB 접근은 `lib/db.ts`의 `getPool()`을 거친다. `pg`를 `lib/` 밖에서 직접 import하지 않는다.
- `components/`는 DB를 직접 읽지 않는다. 데이터는 서버 라우트나 서버 컴포넌트에서 받아 넘긴다.
- `.env`와 실제 인증정보를 읽거나 커밋하지 않는다. 예시 값은 `.env.example`에만 둔다.
- `npm run typecheck`가 `.next/types` 안에서 오류를 내면 `.next`를 지우고 다시 실행한다.
- 코드 주석과 문서는 한국어로 쓴다. 커밋 메시지는 `docs: ...`, `ci: ...` 같은 접두사를 쓴다.

## 가드레일

위 규칙 중 기계가 막는 것:

| 장치 | 막는 것 | 위치 |
|---|---|---|
| ESLint 경계 규칙 | `lib/` 밖의 `pg` import, `components/`의 `@/lib/db` import | `eslint.config.mjs` |
| 편집 후 훅 | 방금 고친 파일의 lint 위반 (Claude Code) | `.claude/hooks/lint-edited.mjs` |
| 종료 전 훅 | 코드 변경이 있는데 `npm run verify`가 실패한 채 끝내는 것 (Claude Code) | `.claude/hooks/verify-on-stop.mjs` |
| 권한 | 강제 push, 이슈 삭제, `.env` 읽기·쓰기를 막고, push·PR 생성·병합·이슈 닫기는 실행 전에 사람에게 묻는다 (Claude Code) | `.claude/settings.json` |
| 커밋 전 검사 | lint·typecheck 실패 상태의 코드 커밋 | `.githooks/pre-commit` |

커밋 전 검사는 저장소를 받은 뒤 한 번 `git config core.hooksPath .githooks`로 켠다.

새 규칙이 확정되면 문서에만 적지 말고 lint 규칙이나 테스트로 추가한다. 오류 메시지에는 고치는 방법을 적는다.

## 아직 정해지지 않은 것

인증 방식, 모임 인원·책 수, 진행 중 변경, 배송, 주소 공개 범위, 캐릭터 수, 별점, 외부 공급자는
[docs/decisions/MVP-POLICY.md](docs/decisions/MVP-POLICY.md)에서 정했다. 기준 목업은 Figma "Pixel · Screens v2 (개선안)"이다.
구현 전에 이 문서의 해당 절을 읽고 따른다.

같은 문서의 "미결정 모음" 표에 있는 항목(URL 경로, 반환 화면, 미도착 처리, 장소 추천 공급자 등)은 임의로 정하지 말고,
담당 이슈의 결정을 따르거나 사람에게 묻는다. 새로 정한 것은 그 문서에 반영한다.

## 백로그와 이슈

- 작업 단위는 `BK-xx`, 기능 묶음은 `F00`~`F06`이다.
- `docs/BACKLOG.md`는 79KB다. 통째로 읽지 말고 `BK-xx`로 검색해 필요한 부분만 읽는다.
- `docs/backlog/issues.json`에 작업별 제목·선행 작업(`dependsOn`)·GitHub 이슈 번호(`githubNumber`)가 있다.
- 진행 상태의 원본은 GitHub 이슈 `zeonzeon-e/ShareReading` #2~#31이다.
- `gh`는 기본 대상을 upstream(`vagus3/ShareReading`)으로 잡는다. 직접 쓸 때는 항상 `-R zeonzeon-e/ShareReading`을 붙인다.

### 이슈 갱신

작업하면서 이슈를 곧바로 갱신한다. `npm run bk`가 올바른 저장소와 이슈 번호를 찾아 준다.

```bash
npm run bk -- list                       # 전체 작업과 상태
npm run bk -- show BK-12                 # 본문, 선행 작업 상태, 체크박스 번호
npm run bk -- start BK-12                # in-progress 라벨 + 시작 댓글
npm run bk -- check BK-12 3              # 체크박스 3번 완료 (uncheck로 되돌림)
npm run bk -- note BK-12 "결정: ..."      # 진행·결정 댓글
npm run bk -- done BK-12 "검증 요약"       # local-done 라벨 + 완료 댓글 (이슈는 닫지 않음)
```

`--dry-run`을 붙이면 GitHub에 쓰지 않고 할 일만 출력한다.
체크박스는 항목을 끝내고 커밋한 직후에 체크한다. 몰아서 하지 않는다.

### 작업 흐름

BK 작업 하나를 구현할 때는 `/implement-bk BK-xx`(`.claude/skills/implement-bk/SKILL.md`)를 따른다:
작업 읽기 → 선행 작업·미확정 사항 확인 → 로컬 브랜치 → 테스트 먼저, 구현, 커밋, 체크 → `npm run verify:full` → `bk-reviewer` 검토 → `done`.
Claude Code가 아닌 도구도 같은 순서를 따른다.

## Git

- **기본은 로컬 브랜치에 로컬 커밋만 한다.** push, PR 생성·병합, main 반영은 사람이 요청할 때만 하고, 실행 전에 확인받는다.
- 강제 push(`--force`, `-f`)는 하지 않는다.
- `main`에서 직접 작업하지 않는다. main 반영 전에 `npm run verify`를 통과시킨다.
- 이슈는 main에 반영된 뒤, 사람이 요청할 때만 닫는다. 닫을 때 `local-done` 라벨을 뗀다.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
