# 블로그 API 계약 v2

- 상태: 구현 기준 확정
- 작업 ID: blog-v2-lifestyle-preview
- 작성자: 메인 / 확인: backend, frontend
- 목적: 사용자당 하나의 개인 블로그. 기존 API와 하위 호환되며, 목록 미리보기(`excerpt`, `thumbnailUrl`)와 본문 사진 업로드·대표 이미지 선택을 지원한다.
- 아래 경로는 서버 기준이다. 프런트는 기존 Axios baseURL과 운영 프록시 설정을 사용한다.

## 인증 및 경로

관리 API는 JWT 필수이며 작성자는 인증 주체에서 결정한다. 타인 글과 존재하지 않는 글은 동일하게 404다. 공개 API는 익명 접근을 허용하며 해당 작성자의 PUBLISHED 글만 반환한다. 공개 목록의 사용자 미존재는 빈 목록으로 처리한다.

| 메서드 | 경로 | 요청 | 성공 |
| --- | --- | --- | --- |
| GET | /api/v1/blog/posts | page, size, status, categoryId | 200 목록 |
| POST | /api/v1/blog/posts | 글 JSON | 201 상세 |
| GET | /api/v1/blog/posts/{postId} | 없음 | 200 상세 |
| PUT | /api/v1/blog/posts/{postId} | 글 JSON | 200 상세 |
| DELETE | /api/v1/blog/posts/{postId} | 없음 | 204 |
| GET | /api/v1/public-blog/{userId}/posts | page, size, categoryId | 200 목록 |
| GET | /api/v1/public-blog/{userId}/posts/{postId} | 없음 | 200 상세 |
| POST | /api/system/files | multipart (`file`, `directory=blog`) | 200 업로드 파일 정보 (`fileId`, `url`, `originalName`) |

- page는 0부터 시작하며 기본값 0, size는 1~50이며 기본값 20이다. 상태 필터는 생략하면 전체다.
- userId는 공개 URL에 쓰는 사용자 로그인 ID이며, postId는 양의 정수다.
- 글 JSON의 필수 필드는 `title`, `bodyMarkdown`, `status`다. `title` 최대 200자, `bodyMarkdown` 최대 100000자, null은 거부한다. `DRAFT`는 빈 제목과 본문을 허용하며 `PRIVATE`/`PUBLISHED`는 모두 공백 이외의 내용이 필요하다. 상태는 `DRAFT`, `PRIVATE`, `PUBLISHED`다.
- 선택 필드:
  - `categoryId`: 양의 정수 또는 `null`. `PUT`에서 필드 생략 시 기존 카테고리 유지.
  - `thumbnailUrl`: 최대 1000자 문자열 또는 `null`. 허용 접두사는 `https://`, `http://`, `/api/files/download/`로 제한하며 제어 문자/NUL 및 위험 스킴(`javascript:`, `data:` 등)은 400 `VALIDATION_FAILED`로 거부한다. `""` 또는 `null` 전달 시 명시적 대표 이미지를 해제한다. `PUT`에서 필드 생략 시 기존 `thumbnailUrl`을 유지한다.
- 상세 예시: `{"id":1,"title":"산책","bodyMarkdown":"![카페](/api/files/download/blog/a.jpg)\n오늘의 기록","status":"PUBLISHED","createdAt":"2026-11-28T01:00:00Z","updatedAt":"2026-11-28T01:00:00Z","publishedAt":"2026-11-28T01:00:00Z","categoryId":2,"thumbnailUrl":"/api/files/download/blog/a.jpg"}`
- 목록 예시: `{"items":[{"id":1,"title":"산책","status":"PUBLISHED","createdAt":"2026-11-28T01:00:00Z","updatedAt":"2026-11-28T01:00:00Z","publishedAt":"2026-11-28T01:00:00Z","categoryId":2,"excerpt":"오늘의 기록","thumbnailUrl":"/api/files/download/blog/a.jpg"}],"page":0,"size":20,"hasNext":false}`
  - 목록의 `excerpt`: `bodyMarkdown`에서 이미지·마크다운 문법을 제거한 평문 요약(최대 160자, 내용 없으면 `""`).
  - 목록의 `thumbnailUrl`: 저장된 `thumbnailUrl`이 있으면 우선 반환하고, `null`이면 `bodyMarkdown`에서 첫 번째 유효 이미지 URL(`https://`, `http://`, `/api/files/download/`)을 자동 추출해 반환한다. 없으면 `null`.
  - 본문 전체(`bodyMarkdown`)는 상세에서만 반환한다. 날짜는 ISO 8601이며 최초 공개 전 `publishedAt`은 `null`이다.
- 관리 목록은 `updatedAt`, `id` 내림차순이며 공개 목록은 `publishedAt`, `id` 내림차순이다. 페이지 범위를 넘으면 빈 `items`다.
- 400 `VALIDATION_FAILED`는 입력 수정, 401은 로그인, 404 `BLOG_POST_NOT_FOUND`는 글 목록으로 돌아가는 흐름으로 처리한다. 익명 공개 상세의 비공개·타인·미존재는 동일하게 404다. 공개 조회 응답은 캐시하지 않는다.

## 저장과 재시도

blog 모듈이 `blog_post`를 소유하며 `author_id`는 `users.id`를 참조한다. 최초 공개 시각은 이후 편집·비공개·재공개 과정에서도 유지한다. 삭제는 확인 후 영구 삭제다. 본문 이미지는 기존 `system` 파일 업로드 API(`POST /api/system/files`, `directory=blog`)를 사용하며, 프런트는 반환된 상대 경로 `url`을 `/api/files/download/<url>`로 정규화해 본문과 `thumbnailUrl`에 사용한다.

클라이언트는 생성 요청 진행 중 중복 제출을 막는다. POST는 멱등 요청이 아니므로 요청 결과가 불확실하면 목록에서 저장 여부를 먼저 확인한다. PUT은 글 전체를 다시 보내며 최초 공개 시각은 덮어쓰지 않는다. DELETE 결과가 불확실한 경우 목록을 새로 불러온다.

## 검증 대상

작성/수정/임시저장/공개 전환, 목록 정렬과 필터, 공개/비공개 상세, 타인 접근 차단, 중복 제출 방지, 영구 삭제 및 빈 목록, `excerpt` 평문 요약 추출, `thumbnailUrl` 명시적 지정/해제/생략 유지/본문 첫 이미지 자동 추출/위험 URL 거부, 프런트 사진 업로드·대표 사진 변경·안 1 디자인(홈/에디터/꾸미기).

## 배포

API 서버 시작 전 대상 PostgreSQL에 `forjun/docs/migrations/blog-post.sql`, `forjun/docs/migrations/blog-category.sql`, `forjun/docs/migrations/blog-post-thumbnail.sql`을 순서대로 적용한다. 마이그레이션 후 블로그 API가 포함된 백엔드와 프런트를 배포한다.
