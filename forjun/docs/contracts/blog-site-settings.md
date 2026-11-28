# 블로그 꾸미기 API 계약 v1

- 작업 ID: blog-site-editor-v1 / 상태: 구현 기준 확정
- blog 모듈의 추가 기능이며 기존 글·카테고리 경로와 데이터는 유지한다. 프런트는 기존 Axios baseURL을 사용한다.
- 관리 경로는 JWT가 필요하며 authorId는 인증 주체에서 결정한다. 미인증은 401. 공개 경로는 익명 접근, Cache-Control: no-store.

| 메서드 | 경로 | JSON 요청 | 성공 응답 |
| --- | --- | --- | --- |
| GET | /api/v1/blog/site-settings | 없음 | 200 {"draftConfig":null,"publishedConfig":null} 또는 저장된 값 |
| PUT | /api/v1/blog/site-settings/draft | Config 객체 | 200 {"draftConfig":Config,"publishedConfig":Config 또는 null} |
| PUT | /api/v1/blog/site-settings/publish | Config 객체 | 200 {"draftConfig":Config,"publishedConfig":Config} |
| GET | /api/v1/public-blog/{userId}/site-settings | 없음 | 200 {"publishedConfig":Config 또는 null} |

## Config

버전 1의 필수 필드는 version, theme, home, article이다. home/article은 화면별 배열이다. 아래는 예시이며, 설정이 없는 블로그는 프런트 기본값으로 렌더링한다.

```json
{"version":1,"theme":{"background":"#FFFFFF","accent":"#335C50","font":"SANS"},"home":[{"id":"h-intro","type":"INTRO","span":12,"breakBefore":false,"text":"일상의 기록"},{"id":"h-category","type":"CATEGORIES","span":3,"breakBefore":true},{"id":"h-latest","type":"LATEST_POSTS","span":9,"breakBefore":false}],"article":[{"id":"a-back","type":"BACK_LINK","span":12,"breakBefore":false},{"id":"a-head","type":"ARTICLE_HEADER","span":12,"breakBefore":false},{"id":"a-body","type":"ARTICLE_BODY","span":12,"breakBefore":false}]}
```

- theme의 background/accent는 #RRGGBB, font는 SANS, SERIF, ROUND 중 하나다. 색상과 글꼴은 홈·상세 공통이다.
- 화면별 블록 최대 24개. id는 1~64자의 영문 대소문자·숫자·하이픈·밑줄이며 화면 안에서 고유하다. span은 정수 1~12, breakBefore는 boolean. 첫 블록에서 breakBefore는 무시한다. 각 화면에서 기존 읽기 기능을 유지하기 위해 홈의 LATEST_POSTS, 상세의 ARTICLE_HEADER와 ARTICLE_BODY는 각각 정확히 하나 필요하다. 다른 블록은 반복 가능하다.
- 홈 type: INTRO, TEXT, DIVIDER, CATEGORIES, LATEST_POSTS, FEATURED_POST. 상세 type: BACK_LINK, ARTICLE_HEADER, ARTICLE_BODY, CATEGORIES, LATEST_POSTS, TEXT, DIVIDER. INTRO/TEXT만 선택적 text(plain text, 최대 1000자)를 가진다. FEATURED_POST만 필수 postId(양의 정수, JS safe integer 범위)를 가진다. 게시 시 해당 ID가 공개인지 강제하지 않고 렌더링 시 해당 작성자의 공개 글 상세 API에서 읽을 수 있을 때만 표시한다.
- 잘못된 필드·누락·타입·범위는 400 VALIDATION_FAILED. 허용 필드 이외의 HTML·CSS·URL 등은 저장하지 않는다. 공개 응답은 publishedConfig만 반환한다.
- 배열 순서대로 채우며 width 합이 12를 넘거나 breakBefore가 있으면 줄을 새로 시작한다. 화면이 좁으면 배열 순서대로 한 블록씩 쌓는다. 자동 줄바꿈 위치는 저장하지 않는다.

## 저장 및 배포

blog_site_settings는 author_id(PK/FK users.id), draft_config(JSONB), published_config(JSONB nullable)를 보관한다. 초안 PUT은 기존 공개 설정을 유지하며 공개 PUT은 요청 설정을 초안과 공개에 원자적으로 적용한다. 동일 PUT 반복은 같은 설정으로 수렴한다. 기존 계정은 데이터 없이 현재 기본 화면을 볼 수 있다. 기존 블로그 마이그레이션 적용 후 blog-site-settings.sql을 적용하고 서버와 프런트를 배포한다.

## 검증 대상

인증·작성자 분리, 공개에서 초안 누출 방지, 검증 오류, 저장/공개/재편집, 기존 홈·상세 URL, 드래그 옆/위·아래 배치, 너비 넘침 자동 줄바꿈, 모바일, 대표 글 비공개 처리.


## 검증 결과

백엔드 선택 테스트 68개(사이트 설정 23개), 프런트 기본 검증, 배치 계산과 편집·API 모의 응답 검증이 통과했다. Chrome에서 모의 데이터로 360px·1200px 화면의 블록 배치를 확인했다. 브라우저에서의 실제 드래그, 실제 API·PostgreSQL 연동 및 마이그레이션 실행은 검증 범위에서 제외했다.
