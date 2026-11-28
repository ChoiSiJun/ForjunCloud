# 블로그 카테고리 API 계약 v2

- 작업 ID: blog-category-v2 / 상태: 구현 기준 확정
- v1 계약은 blog.md에 보존한다. 아래 변경은 API v1 경로를 확장한다. 프런트는 기존 Axios baseURL을 사용한다.
- 관리 경로는 JWT와 작성자 소유권이 필요하다. 타인과 미존재 카테고리는 동일하게 404 BLOG_CATEGORY_NOT_FOUND다. 공개 경로는 익명이며 no-store다.

| 메서드 | 경로 | 요청 | 성공 |
| --- | --- | --- | --- |
| GET | /api/v1/blog/categories | 없음 | 200 카테고리 배열 |
| POST | /api/v1/blog/categories | {"name":"일상"} | 201 카테고리 |
| PUT | /api/v1/blog/categories/{categoryId} | {"name":"기록"} | 200 카테고리 |
| PUT | /api/v1/blog/categories/order | {"categoryIds":[2,1]} | 200 새 순서 카테고리 배열 |
| DELETE | /api/v1/blog/categories/{categoryId} | 없음 | 204 |
| GET | /api/v1/public-blog/{userId}/categories | 없음 | 200 공개 글이 있는 카테고리 배열 |

- 카테고리 JSON은 {"id":1,"name":"일상","sortOrder":0}이다. sortOrder, id 오름차순으로 반환한다. 새 항목은 끝에 추가한다. 이름은 앞뒤 공백을 제거하고 1~50자다. 동일 작성자 내 정확히 같은 이름은 409 BLOG_CATEGORY_DUPLICATE다. 재정렬은 작성자의 모든 현재 ID를 중복 없이 한 번씩 보내며 불일치는 400 VALIDATION_FAILED다. 잘못된 입력은 400이다. 로그인하지 않은 관리 요청은 401이다.
- v1 글 목록 두 경로에 선택 query categoryId를 추가한다. 양의 정수는 해당 카테고리, 0은 미분류, 생략은 전체다. 다른 작성자의 ID 및 없는 카테고리 필터는 빈 목록이다. 기존 글 상세·목록 응답에 categoryId(number 또는 null)를 추가한다.
- 글 POST/PUT JSON에 categoryId(number 또는 null)를 선택적으로 넣는다. 생성에서 생략 또는 null은 미분류다. 수정에서 생략은 현재 카테고리를 보존하며 명시적 null은 미분류로 바꾼다. 타인/미존재 연결은 404다. 나머지 v1 검증 규칙과 글 경로, 정렬은 유지한다.
- 신규 blog_category는 id, author_id(FK users.id), name, sort_order를 저장한다. 기존 blog_post.category_id는 NULL 허용이며 삭제 시 SET NULL이다. 앱과 DB에서 다른 사용자의 카테고리 연결을 차단한다. 카테고리 삭제는 글 본문·상태·주소를 보존한다.
- 프런트: /forjun/blog 홈은 최신 공개 글과 작성자 소유 카테고리를 보여준다. /forjun/blog/manage에 글 관리, /forjun/blog/categories에 카테고리 관리, 기존 new/edit 경로는 유지한다. 방문자 /web/:userId/blog 및 상세 경로는 유지하고 공개 글이 있는 카테고리만 메뉴에 표시한다. 전체 글과 미분류 필터를 제공한다.
- 순서 저장과 글 수정은 다시 요청해도 같은 상태로 수렴한다. 생성 실패 결과가 불명확하면 목록을 먼저 새로 읽는다. 삭제는 확인 후 진행한다.
- 검증: 빈 카테고리의 공개 제외, 본인/타인 접근, 글 필터, 미분류와 삭제, 이전 클라이언트 글 수정, 순서와 중복, 기존 목록/상세 경로.
- 배포: 기존 blog-post.sql 적용 후 blog-category.sql을 적용하고 서버·프런트를 배포한다.


## 검증 결과

백엔드 선택 테스트 45개(블로그 17개, 관련 회귀 28개), 프런트 기본 검증과 화면 모의 응답 검사를 통과했다. 실제 PostgreSQL 마이그레이션과 프런트·백엔드·DB 연동은 실행하지 않았다.
