# API 계약 변경서 — Career UI/UX 개선 및 신규 기능

- 상태: 구현 기준 확정
- 계약 버전·작업 ID: v1.0 / career-ux-enhancements
- 작성자: 메인 / 확인: backend, frontend
- 목적과 호환성:
  - Career(Personal, History) 화면의 외부 링크/연락처, 프로필 이미지 명시적 삭제, 프로젝트별 공개/비공개, 대표 프로젝트 고정(Pin), 전체(ALL) 이력 통합 조회를 지원한다.
  - 모든 신규 필드는 optional(nullable)이며 기존 클라이언트가 필드를 생략하더라도 기존 동작과 완전히 호환된다.

---

## 1. Personal API

### 메서드·경로
- `POST /api/v1/personal` (인증 필요, 본인)
- `GET /api/v1/personal` (인증 필요, 본인)
- `GET /api/v1/public-personal?userId={userId}` (공개, 대상 사용자의 `personalPrivate == PUBLIC` 필요)

### 요청 JSON (`POST /api/v1/personal` — `SavePersonalRequest`)
기존 필드 유지 + 아래 선택 필드 추가:
```json
{
  "name": "홍길동",
  "job": "백엔드 개발자",
  "education": "OO대학교",
  "gradePointAverage": "4.0/4.5",
  "introduction": "...",
  "profile_image_id": "file-id-or-null",
  "removeProfileImage": false,
  "email": "user@example.com",
  "githubUrl": "https://github.com/username",
  "linkedinUrl": "https://linkedin.com/in/username",
  "websiteUrl": "https://example.com",
  "awards": [{ "awardName": "..." }],
  "companies": [{ "companyName": "...", "startDate": "2022.01", "endDate": "" }],
  "skills": [{ "skillCategory": "Backend", "skillName": "Java" }],
  "certificates": [{ "certificateName": "...", "certificateAcquisitionOrganization": "...", "certificateAcquisitionDate": "2023.05" }]
}
```
- `removeProfileImage`: `boolean | null`
  - `true`이면 기존 `profile_image_id`를 `null`로 초기화한다 (`profile_image_id`가 함께 전달되지 않을 때 이미지 제거).
  - `false` 또는 `null`/누락이면 기존 `docs/personal-images.md` 계약을 그대로 유지한다 (`profile_image_id == null` 시 기존 이미지 보존).
- `email`, `githubUrl`, `linkedinUrl`, `websiteUrl`: `string | null` (빈 문자열 또는 null 허용, trim 후 저장 가능).

### 성공 상태·응답 JSON (`GET /api/v1/personal`, `GET /api/v1/public-personal` — `PersonalDetailResponse`)
기존 필드 유지 + 아래 필드 추가 (camelCase):
```json
{
  "id": 1,
  "job": "백엔드 개발자",
  "name": "홍길동",
  "education": "OO대학교",
  "gradePointAverage": "4.0/4.5",
  "introduction": "...",
  "profileImageUrl": "/api/v1/files/...",
  "profileImageId": "file-id",
  "email": "user@example.com",
  "githubUrl": "https://github.com/username",
  "linkedinUrl": "https://linkedin.com/in/username",
  "websiteUrl": "https://example.com",
  "awards": [],
  "companies": [],
  "skills": [],
  "certificates": []
}
```
- `email`, `githubUrl`, `linkedinUrl`, `websiteUrl`은 미설정 시 `null` 또는 `""`.

---

## 2. History API

### 메서드·경로
- `POST /api/v1/history` (인증 필요, 본인)
- `PUT /api/v1/history/{historyId}` (인증 필요, 소유자)
- `GET /api/v1/history/{historyId}` (인증 필요, 소유자)
- `GET /api/v1/history/list?category={category}` (인증 필요, 본인)
- `GET /api/v1/public-history/list?userId={userId}&category={category}` (공개, 대상 사용자의 `historyPrivate == PUBLIC` 필요)

### 요청 JSON (`POST /api/v1/history`, `PUT /api/v1/history/{historyId}`)
기존 필드 유지 + 아래 선택 필드 추가:
```json
{
  "id": 1,
  "category": "SI",
  "project": "프로젝트명",
  "subject": "주제",
  "description": "마크다운 설명",
  "historySkill": ["Java", "React"],
  "historyStartDate": "2024-01-01",
  "historyEndDate": "2024-06-30",
  "isPublic": true,
  "pinned": false
}
```
- `isPublic`: `boolean | null` — 누락 또는 `null`이면 `true`(공개)로 저장한다.
- `pinned`: `boolean | null` — 누락 또는 `null`이면 `false`(고정 안 함)로 저장한다.
- `historyEndDate`: 진행 중 프로젝트를 지원하기 위해 `null` 허용(선택) 또는 날짜 전달 가능. 단, `historyStartDate`와 `historyEndDate`가 모두 있고 `historyStartDate > historyEndDate`인 경우 프런트 검증에서 차단하고 백엔드에서도 `BAD_REQUEST`를 반환한다.

### 조회 쿼리 및 정렬 규칙
- `GET /api/v1/history/list?category={category}`:
  - `category`가 `"ALL"`(대소문자 무시) 또는 빈 값이면 해당 사용자의 모든 카테고리 이력을 반환한다.
  - 기존 `"SI"`, `"SM"`, `"RND"`, `"TOY"`는 해당 카테고리만 반환한다.
  - 정렬 순서: `pinned == true` 우선 → `historyStartDate` 내림차순(최신순).
- `GET /api/v1/public-history/list?userId={userId}&category={category}`:
  - `category`가 `"ALL"`(대소문자 무시)이면 해당 사용자의 모든 카테고리 공개 이력을 반환한다.
  - `isPublic == false`인 항목은 응답에서 제외한다(`isPublic == null || isPublic == true`만 공개).
  - 정렬 순서: `pinned == true` 우선 → `historyStartDate` 내림차순.

### 성공 상태·응답 JSON (`HistoryDetailResponse`)
기존 필드 유지 + 아래 필드 추가:
```json
{
  "id": 1,
  "category": "SI",
  "project": "프로젝트명",
  "subject": "주제",
  "description": "마크다운 설명",
  "historySkill": ["Java", "React"],
  "historyStartDate": "2024-01-01",
  "historyEndDate": "2024-06-30",
  "isPublic": true,
  "pinned": false
}
```
- 응답의 `isPublic`은 항상 `boolean`(`null`일 경우 `true`로 정규화), `pinned`는 항상 `boolean`(`null`일 경우 `false`로 정규화).

---

## 3. 저장 영향 및 마이그레이션
- `personal` 테이블 추가 컬럼: `email VARCHAR(255)`, `github_url VARCHAR(500)`, `linkedin_url VARCHAR(500)`, `website_url VARCHAR(500)` (모두 nullable).
- `history` 테이블 추가 컬럼: `is_public BOOLEAN`, `pinned BOOLEAN` (기존 행 호환을 위해 nullable 허용, 도메인에서 기본값 `true` / `false` 적용).
- 마이그레이션 SQL은 `forjun/docs/migrations/career-ux-enhancements.sql`에 제공한다.

## 4. 검증 사례
- Personal:
  - 외부 링크/이메일 저장 및 조회 (본인/공개)
  - `removeProfileImage: true` 시 `profileImageId` 초기화, `false`/누락 시 기존 `profile_image_id: null` 보존 동작 유지
- History:
  - `isPublic`, `pinned` 기본값 처리 및 수정 반영
  - `category=ALL`로 본인 전체 이력 조회 및 공개 전체 이력 조회
  - `public-history/list`에서 `isPublic=false` 항목 제외 및 `pinned=true` 상단 정렬
  - `historyStartDate > historyEndDate` 입력 시 오류 처리
  - 기존 `HistoryServiceTest`, `HistoryRequestValidationTest`, `PersonalImageTest`, `PageViewServiceTest` 회귀 없음
