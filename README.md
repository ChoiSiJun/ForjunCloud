# ForTunCloud

개인 프로필과 프로젝트 이력을 관리·공개하는 서비스입니다.
백엔드, 프런트, AI 개발 하네스를 상위 Git 저장소 하나에서 관리하는 구성을 목표로 합니다.
각 프로젝트의 디렉터리와 빌드·실행 방식은 유지합니다.

## 구성

```text
ForTunCloud/
├── forjun/           Java 17 / Spring Boot 3.5.7 백엔드
├── forjunView/       React 18 / TypeScript / Vite / Yarn Workspaces
├── AGENTS.md         공통 작업 규칙과 작업별 지침 선택
├── .codex/           에이전트 설정
└── harness/          하네스 운영 문서와 협업 템플릿
```

백엔드는 도메인별 헥사고날 구조를 사용하며, 향후 모듈별 서버 분리를 고려해 포트와 데이터 소유권을 유지합니다.
프런트의 실제 앱은 `forjunView/package/home`, 공유 라이브러리 공간은 `package/core`, UI 확인 도구는 Storybook입니다.
단일 저장소여도 서버 실행·빌드·배포는 각각 수행합니다.

## 개발 환경

- JDK 17, PostgreSQL
- Node.js 20 계열 개발 환경, 저장소에 포함된 Yarn 4.1.1
- Windows PowerShell: 제공된 검증 스크립트 실행

Gradle은 `forjun/gradlew.bat`, Yarn은 `forjunView/.yarn/releases/yarn-4.1.1.cjs`를 사용합니다.
프런트 의존성 설치에는 Yarn만 사용합니다.

## 로컬 설정과 실행

아래 명령은 각각 **상위 저장소 루트**에서 시작합니다. 서버는 별도 터미널에서 실행합니다.
기존 프런트 로컬 설정이 있으면 복사 명령으로 덮어쓰지 마세요.

### 백엔드

`application.yml`과 `application-prod.yml`을 Git에서 함께 받습니다.
PostgreSQL DB를 준비하고 서버를 실행할 터미널 또는 IDE에 아래 값을 설정합니다.

| 환경 변수 | 값 |
| --- | --- |
| `DB_URL` | PostgreSQL JDBC URL |
| `DB_USERNAME`, `DB_PASSWORD` | 해당 환경의 DB 접속 계정과 비밀번호 |
| `JWT_SECRET_KEY` | 해당 환경의 JWT 서명 키 |
| `SERVER_PORT` | 서버 포트. 기본값은 `8085` |
| `FILE_UPLOAD_PATH` | 업로드 디렉터리. 개발 기본값은 `./uploads/`, 운영에서는 지정 필요 |
| `FILE_UPLOAD_DOMAIN` | 파일 URL의 공개 주소. 개발 기본값은 `http://localhost:8085`, 운영에서는 지정 필요 |

JWT 키는 HS256에 사용할 충분한 길이의 임의 비밀값(UTF-8 기준 최소 32바이트)을 사용합니다.
기본 개발 설정은 `ddl-auto: update`이므로 개발 전용 DB에 연결합니다. 운영 프로필은 `validate`를 사용합니다.
기존 DB의 스키마 변경은 [프로필 이미지 문서](forjun/docs/personal-images.md)의 SQL을 확인한 뒤 적용합니다.

```powershell
Set-Location forjun
.\gradlew.bat bootRun
```

기본 주소는 `http://localhost:8085`입니다. 실제 접속 정보와 JWT 키는 커밋하지 않습니다.

### 프런트

```powershell
Copy-Item forjunView/package/home/.env.dev.example forjunView/package/home/.env.dev
Copy-Item forjunView/package/home/.env.prod.example forjunView/package/home/.env.prod
Set-Location forjunView
node .yarn/releases/yarn-4.1.1.cjs install --immutable
node .yarn/releases/yarn-4.1.1.cjs dev
```

기본 주소는 `http://localhost:3001`입니다. 개발 API 주소는 `.env.dev`의 `VITE_REST_API`로 지정합니다.
`VITE_` 값은 브라우저에 포함되므로 비밀값을 넣지 않습니다.

## 검증

아래 명령은 상위 저장소 루트에서 실행합니다.

| 범위 | 명령 |
| --- | --- |
| 백엔드 기존 DB 없는 단위 테스트 | `powershell -NoProfile -File forjun/scripts/verify.ps1` |
| 백엔드 전체 테스트 | `powershell -NoProfile -File forjun/scripts/verify.ps1 -Suite full` |
| 프런트 lint·타입·프로필 시나리오 | `powershell -NoProfile -File forjunView/scripts/verify.ps1` |
| 프런트 서비스 빌드 포함 | `powershell -NoProfile -File forjunView/scripts/verify.ps1 -Suite full` |
| Storybook 빌드까지 포함 | `powershell -NoProfile -File forjunView/scripts/verify.ps1 -Suite full -Storybook` |

테스트 DB는 준비되어 있으며 `@SpringBootTest`(`@Tag("integration")`, `@ActiveProfiles("test")`)는 `forjun/src/test/resources/application-test.yml`의 `TEST_DB_*`·`TEST_JWT_SECRET_KEY` 환경 변수를 사용합니다. 실행 전 실제 테스트 DB 연결과 데이터 정리 방식을 확인합니다.
스크립트 성공은 브라우저 E2E 성공과 다릅니다. 변경 영향에 따라 관련 테스트를 선택합니다.

- [백엔드 검증 안내](forjun/docs/harness/TESTING.md)
- [프런트 검증 안내](forjunView/docs/harness/TESTING.md)

## 빌드와 운영 설정

백엔드는 `forjun`에서 `.\gradlew.bat bootJar`, 프런트는 `forjunView`에서
`node .yarn/releases/yarn-4.1.1.cjs build`로 빌드합니다.
프런트 산출물은 `forjunView/package/home/dist`입니다.
운영 프런트 예제의 API 주소 `/server`는 `forjunView/default.conf`의 프록시 구성을 전제로 합니다.
이 설정은 `backend:8085`로 전달하므로 실제 배포의 호스트·네트워크와 일치시켜야 합니다.
운영 백엔드는 `SPRING_PROFILES_ACTIVE=prod`로 실행합니다. 운영용 환경 변수는 배포 환경에서 공급합니다.

## 하네스와 Git 작업

메인은 요청 진단·범위 설정·API 계약 확정을 담당하고, 백엔드(`forjun`)·프런트(`forjunView`) 수정과 검증(QA)은 각 담당 에이전트에 위임합니다.
공통 지침은 [AGENTS.md](AGENTS.md), 상세 운영은 [하네스 안내](harness/README.md)를 참고하세요.
버그 수정·기능 개선 절차는 [백엔드 유지보수 스킬](forjun/.agents/skills/forjun-maintenance/SKILL.md)과 [프런트 유지보수 스킬](forjunView/.agents/skills/forjun-view-maintenance/SKILL.md)에 있습니다.

브랜치·스테이징·커밋·push·merge 등 Git 변경 작업은 사용자가 수행합니다.
AI는 명시적인 요청이 없으면 읽기 전용 Git 조회와 코드 수정·검증만 수행합니다.

## 저장소 관리 참고

상위 `ForTunCloud` 단일 Git 저장소에서 백엔드, 프런트, 하네스 설정을 함께 관리합니다.
루트 `.gitignore`는 빌드·의존성·캐시·업로드·로컬 설정을 제외하며, 하위 `.gitignore`도 해당 경로에서 계속 적용됩니다.
설정 예제·잠금 파일·Wrapper·하네스·CI 워크플로는 버전 관리 대상입니다.

## 상세 문서

- [프런트 구조와 명령](forjunView/PROJECT_STRUCTURE.md) — 문서의 루트는 `forjunView` 기준
- [백엔드 아키텍처](forjun/docs/harness/ARCHITECTURE.md)
- [API 계약 템플릿](harness/API_CONTRACT_TEMPLATE.md)
