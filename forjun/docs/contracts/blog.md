# 블로그 API 계약 v1

- 상태: 구현 기준 확정
- 작업 ID: blog-v1
- 목적: 사용자당 하나의 개인 블로그. 기존 API와 호환되며 프런트/백엔드 동시 배포가 필요하다.
- 아래 경로는 서버 기준이다. 프런트는 기존 Axios baseURL과 운영 프록시 설정을 사용한다.

## 인증 및 경로

관리 API는 JWT 필수이며 작성자는 인증 주체에서 결정한다. 타인 글과 존재하지 않는 글은 동일하게 404다. 공개 API는 익명 접근을 허용하며 해당 작성자의 PUBLISHED 글만 반환한다. 공개 목록의 사용자 미존재는 빈 목록으로 처리한다.

| 메서드 | 경로 | 요청 | 성공 |
| --- | --- | --- | --- |
| GET | /api/v1/blog/posts | page, size, status | 200 목록 |
| POST | /api/v1/blog/posts | 글 JSON | 201 상세 |
| GET | /api/v1/blog/posts/{postId} | 없음 | 200 상세 |
| PUT | /api/v1/blog/posts/{postId} | 글 JSON | 200 상세 |
| DELETE | /api/v1/blog/posts/{postId} | 없음 | 204 |
| GET | /api/v1/public-blog/{userId}/posts | page, size | 200 목록 |
| GET | /api/v1/public-blog/{userId}/posts/{postId} | 없음 | 200 상세 |

- page는 0부터 시작하며 기본값 0, size는 1~50이며 기본값 20이다. 상태 필터는 생략하면 전체다.
- userId는 공개 URL에 쓰는 사용자 로그인 ID이며, postId는 양의 정수다.
- 글 JSON의 필수 필드는 title, bodyMarkdown, status다. title 최대 200자, bodyMarkdown 최대 100000자, null은 거부한다. DRAFT는 빈 제목과 본문을 허용하며 PRIVATE/PUBLISHED는 모두 공백 이외의 내용이 필요하다. 상태는 DRAFT, PRIVATE, PUBLISHED다.
- 상세 예시: {"id":1,"title":"산책","bodyMarkdown":"오늘의 기록","status":"PUBLISHED","createdAt":"2026-11-28T01:00:00Z","updatedAt":"2026-11-28T01:00:00Z","publishedAt":"2026-11-28T01:00:00Z"}
- 목록은 {"items":[{"id":1,"title":"산책","status":"PUBLISHED","createdAt":"2026-11-28T01:00:00Z","updatedAt":"2026-11-28T01:00:00Z","publishedAt":"2026-11-28T01:00:00Z"}],"page":0,"size":20,"hasNext":false} 형태다. 본문은 상세에서만 반환한다. 날짜는 ISO 8601이며 최초 공개 전 publishedAt은 null이다.
- 관리 목록은 updatedAt, id 내림차순이며 공개 목록은 publishedAt, id 내림차순이다. 페이지 범위를 넘으면 빈 items다.
- 400 VALIDATION_FAILED는 입력 수정, 401은 로그인, 404 BLOG_POST_NOT_FOUND는 글 목록으로 돌아가는 흐름으로 처리한다. 익명 공개 상세의 비공개·타인·미존재는 동일하게 404다. 공개 조회 응답은 캐시하지 않는다.

## 저장과 재시도

blog 모듈이 blog_post를 소유하며 author_id는 users.id를 참조한다. 최초 공개 시각은 이후 편집·비공개·재공개 과정에서도 유지한다. 삭제는 확인 후 영구 삭제다. 첫 버전은 텍스트 Markdown이며 파일 업로드는 포함하지 않는다.

클라이언트는 생성 요청 진행 중 중복 제출을 막는다. POST는 멱등 요청이 아니므로 요청 결과가 불확실하면 목록에서 저장 여부를 먼저 확인한다. PUT은 글 전체를 다시 보내며 최초 공개 시각은 덮어쓰지 않는다. DELETE 결과가 불확실한 경우 목록을 새로 불러온다.

## 검증 대상

작성/수정/임시저장/공개 전환, 목록 정렬과 필터, 공개/비공개 상세, 타인 접근 차단, 중복 제출 방지, 영구 삭제 및 빈 목록.


## 배포

API 서버 시작 전 대상 PostgreSQL의 기존 users 테이블이 준비된 상태에서 forjun/docs/migrations/blog-post.sql을 적용한다. 마이그레이션 후 블로그 API가 포함된 백엔드와 메뉴가 포함된 프런트를 배포한다.

## 검증 결과

백엔드 선택 테스트 38개(블로그 10개 및 관련 회귀 28개)와 프런트 화면의 모의 응답 검사를 통과했다. 실제 PostgreSQL DDL 적용과 프런트·백엔드·DB 연동은 검증 범위에서 제외했다.
