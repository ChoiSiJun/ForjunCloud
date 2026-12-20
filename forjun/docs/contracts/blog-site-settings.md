# 블로그 꾸미기 API 계약 v1.2 (v1 / v1.1 완전 하위 호환)

- 작업 ID: blog-site-editor-v1.2-redesign / 상태: 구현 기준 확정
- 작성자: 메인 / 확인: backend, frontend
- blog 모듈의 확장 기능이며 기존 v1/v1.1 JSONB 데이터, 글·카테고리 경로와 100% 하위 호환된다. 별도 DB 마이그레이션은 불필요하다.
- 관리 경로는 JWT가 필요하며 authorId는 인증 주체에서 결정한다. 미인증은 401. 공개 경로는 익명 접근, Cache-Control: no-store.

| 메서드 | 경로 | JSON 요청 | 성공 응답 |
| --- | --- | --- | --- |
| GET | /api/v1/blog/site-settings | 없음 | 200 `{"draftConfig":null,"publishedConfig":null}` 또는 저장된 값 |
| PUT | /api/v1/blog/site-settings/draft | Config 객체 | 200 `{"draftConfig":Config,"publishedConfig":Config 또는 null}` |
| PUT | /api/v1/blog/site-settings/publish | Config 객체 | 200 `{"draftConfig":Config,"publishedConfig":Config}` |
| GET | /api/v1/public-blog/{userId}/site-settings | 없음 | 200 `{"publishedConfig":Config 또는 null}` |

## Config (`version: 1` 유지, 선택 필드 확장)

필수 필드는 `version`(1), `theme`, `home`, `article`이다. 신규 필드는 모두 선택(optional)이며 생략 시 기존 기본값으로 동작한다. 명시적 `null`이나 허용되지 않은 빈 값은 400 `VALIDATION_FAILED`로 거부한다.

### Theme
- 필수: `background` (`#RRGGBB`), `accent` (`#RRGGBB`), `font` (`SANS` | `SERIF` | `ROUND`)
- 선택: `mood` (`CLEAN` | `COZY` | `PLAYFUL`, 미지정 시 `CLEAN`)

### Block 공통 및 타입별 허용 필드
- 공통 필수: `id` (`[a-zA-Z0-9_-]{1,64}`, 화면 내 고유), `type`, `span` (정수 1~12), `breakBefore` (boolean)
- 화면별 최대 24개. 홈은 `LATEST_POSTS` 정확히 1개, 상세는 `ARTICLE_HEADER`와 `ARTICLE_BODY` 각 1개 필수.
- 허용 타입:
  - 홈: `INTRO`, `TEXT`, `DIVIDER`, `CATEGORIES`, `LATEST_POSTS`, `FEATURED_POST`, `PROFILE`, `LINKS`, `IMAGE`, `QUOTE`, `CALLOUT`, `SPACER`
  - 상세: `BACK_LINK`, `ARTICLE_HEADER`, `ARTICLE_BODY`, `CATEGORIES`, `LATEST_POSTS`, `TEXT`, `DIVIDER`, `PROFILE`, `LINKS`, `IMAGE`, `QUOTE`, `CALLOUT`, `SPACER`
- 타입별 허용 선택/필수 필드:
  - `INTRO`: 선택 `text` (<=1000), `subtitle` (<=300), `imageUrl` (유효 이미지 URL), `align` (`LEFT` | `CENTER`)
  - `TEXT`: 선택 `text` (<=1000)
  - `CATEGORIES`: 선택 `orientation` (`HORIZONTAL` | `VERTICAL`, 미지정 시 `HORIZONTAL`)
  - `LATEST_POSTS`: 선택 `layout` (`LIST` | `GRID` | `COMPACT`, 미지정 시 `LIST`)
  - `FEATURED_POST`: 필수 `postId` (1 ~ JS safe integer)
  - `PROFILE`: 선택 `text` (이름/닉네임, <=100), `subtitle` (짧은 소개, <=300), `imageUrl` (유효 이미지 URL), `align` (`LEFT` | `CENTER`)
  - `LINKS`: 선택 `text` (섹션 제목, <=100), `links` (배열 최대 8개, 각 항목 `{ "label": string(1~40자, 공백만 불가), "url": string(<=500자, http:// 또는 https:// 유효 호스트만 허용) }`)
  - `IMAGE`: 선택 `imageUrl` (유효 이미지 URL), `text` (캡션, <=200), `align` (`LEFT` | `CENTER`)
  - `QUOTE`: 선택 `text` (인용 문구, <=500), `subtitle` (출처, <=100), `align` (`LEFT` | `CENTER`)
  - `CALLOUT`: 선택 `text` (제목, <=100), `subtitle` (내용, <=500)
  - `SPACER`: 선택 `spacerSize` (`SM` | `MD` | `LG`, 미지정 시 `MD`)
  - `DIVIDER`, `BACK_LINK`, `ARTICLE_HEADER`, `ARTICLE_BODY`: 공통 필드만 허용

### 보안 및 유효성 검증
- `imageUrl`: `BlogPostPreview.isValidThumbnailUrl`과 동일 기준(소문자 `https://`, `http://` 유효 호스트 또는 `/api/files/download/<1자 이상>`, 공백·제어문자·NUL·역슬래시·`..`·`%2e%2e` 차단, 최대 1000자).
- `links[].url`: 소문자 `https://` 또는 `http://` 유효 호스트만 허용(최대 500자, 공백·제어문자·NUL·역슬래시·`javascript:`·`data:` 차단).
- 허용되지 않은 필드·타입·범위·명시적 `null`은 모두 400 `VALIDATION_FAILED`.

## 저장 및 배포

`blog_site_settings`의 JSONB 컬럼을 그대로 사용하므로 DB 마이그레이션이 불필요하다. 서버와 프런트를 동시 배포하면 기존 v1/v1.1 설정이 그대로 유지되면서 신규 블록과 카테고리 수직/수평 옵션을 바로 사용할 수 있다.
