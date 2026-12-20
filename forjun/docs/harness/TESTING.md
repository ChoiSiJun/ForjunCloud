# 백엔드 검증

저장소 루트에서 Java 17과 Gradle Wrapper를 사용한다.

```powershell
powershell -NoProfile -File scripts/verify.ps1
powershell -NoProfile -File scripts/verify.ps1 -Suite full
```

기본 `unit`은 Gradle `unitTest` 태스크를 실행하며 `@Tag("integration")`이 붙지 않은
모든 단위 테스트와 아키텍처 경계 테스트(`ArchitectureBoundaryTest`)를 자동으로 포함한다.
DB나 Spring 전체 컨텍스트가 필요한 통합 테스트에는 `@Tag("integration")`을 붙여 `unitTest`에서 제외한다.
`full`은 Gradle `test` 태스크로 통합 테스트를 포함한 모든 테스트를 실행한다.

Full에는 `@Tag("integration")` 및 `@ActiveProfiles("test")`가 지정된 `@SpringBootTest contextLoads`가 포함된다.
`src/test/resources/application-test.yml`은 개발 DB(`DB_URL`)에 실수로 연결되지 않도록
`TEST_DB_URL`, `TEST_DB_USERNAME`, `TEST_DB_PASSWORD`, `TEST_JWT_SECRET_KEY` 환경 변수를 참조하며,
`spring.jpa.hibernate.ddl-auto: validate`, `spring.jpa.show-sql: false`, `file.upload.resource-path: ./build/test-uploads/`를 사용한다.
실행 전 테스트 DB 준비와 테스트 전용 환경 변수·데이터 격리·정리 방식을 확인한다.
스크립트는 DB를 생성·초기화하지 않는다. HTTP/E2E 요청 데이터는 테스트 메서드 롤백만으로 정리된다고 가정하지 않는다.

Gradle 캐시는 `-GradleUserHome <쓰기 가능한 캐시 경로>`로 지정할 수 있다.
기존 캐시가 없는 새 경로에서는 배포본·의존성 다운로드를 위한 네트워크가 필요하다.
스크립트는 캐시를 삭제하거나 시스템 환경 변수를 영구 변경하지 않는다.

실패 시 종료 코드와 첫 원인을 보고한다. 잠금 파일 생성 실패, 다운로드 실패, DB 연결 실패는
환경 실패이며 테스트 통과의 근거가 아니다. 이전 실행 보고서를 이번 실행 결과로 재사용하지 않는다.
계약·권한 변경에는 해당 HTTP 상태/JSON도 검증한다. 현재 스크립트에 HTTP/E2E 검사는 없다.
