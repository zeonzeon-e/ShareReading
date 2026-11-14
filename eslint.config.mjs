import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

const pgOutsideLib = {
  name: 'pg',
  message:
    "pg는 lib/ 안에서만 import합니다. DB가 필요하면 '@/lib/db'의 getPool()을 쓰고, 필요한 타입은 lib/에서 다시 내보내세요.",
};

const dbInComponents = {
  name: '@/lib/db',
  message:
    'components/는 DB를 직접 읽지 않습니다. 서버 라우트나 서버 컴포넌트(app/)에서 조회한 뒤 props로 넘기세요.',
};

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // eslint-config-next 기본 제외 목록을 명시적으로 유지
  globalIgnores([
    '.next/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    'test-results/**',
    'playwright-report/**',
  ]),
  // 구조 경계: 확정된 규칙만 둔다 (AGENTS.md "규칙" 참고)
  {
    files: ['**/*.{ts,tsx,mts}'],
    ignores: ['lib/**'],
    rules: {
      'no-restricted-imports': ['error', { paths: [pgOutsideLib] }],
    },
  },
  {
    files: ['components/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': ['error', { paths: [pgOutsideLib, dbInComponents] }],
    },
  },
]);

export default eslintConfig;
