# design.md - 선박 의약품 재고 관리 시스템 설계
`requirements.md`의 요구사항을 어떻게 구현할지 정의한다. 결정의 근거는 `decisions.md`.

## 1. 데이터 모델
### 1. 개념 층위
- 정책 층: `tb_stock_requirement`: 이 배가 이 약품을 최소 몇 개 비치해야 하는지.
- 물리 층: `tb_stock_lot`: 유효기한이 로트마다 다른 실제 재고.
- 이력 층: `tb_usage_record`, `tb_usage_lot_allocation`: 누가, 언제, 얼마를 어느 로트에서 사용했는지.
- 사용자: `tb_user`: 관리자와 의무사관. 의무사관은 소속 선박이 하나.

### 2. ERD
- 정책과 물리는 직접 FK로 잇지 않고 둘 다 `(ship, medication)`만 참조한다. 부족 여부는 조회 시점에 조인해 계산한다.
- `usage_record` 1건은 여러 `usage_lot_allocation`을 거쳐 `stock_lot`들과 연결된다. 사용 1건의 로트별 분배와 취소 복원의 뼈대다.

### 3. 테이블
- DDL은 `src/main/resources/db/migration`(V1~V7). 모든 테이블은 `id`(IDENTITY)와 `created_at`을 가지고, 시각은 `TIMESTAMPTZ`, 유효기한은 `DATE`.
- 가용 재고, 부족, 만료, 임박의 정의는 `requirements.md` 3장.

| 테이블                    | 주요 컬럼(길이)                                                                                                                               | 제약·인덱스                                                                                                 |
|---------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------|
| `tb_ship`                 | `name`(50)                                                                                                                                    | `uq_ship_name`: `lower(name)` 유니크                                                                        |
| `tb_user`                 | `login_id`(30), `name`(30), `password`(해시), `role`, `email`(100), `ship_id`                                                                 | `uq_user_login`, `uq_user_email`, `chk_user_ship`(관리자는 `ship_id` 없음, 의무사관은 있음)                 |
| `tb_medication`           | `name`(50), `category`(30, NULL 허용), `unit`(20)                                                                                             | `uq_medication_name_unit`: `lower(name), lower(unit)` 유니크                                                |
| `tb_stock_requirement`    | `ship_id`, `medication_id`, `min_quantity`                                                                                                    | `uq_requirement(ship_id, medication_id)`, `min_quantity >= 0`                                               |
| `tb_stock_lot`            | `lot_number`(50), `initial_quantity`, `remaining_quantity`, `status`, `expiry_date`, `received_at`, `received_by`, 폐기 시각·폐기자·사유(255) | `uq_lot(ship_id, medication_id, lot_number)`, `0 <= remaining_quantity <= initial_quantity`, `idx_lot_fefo` |
| `tb_usage_record`         | `total_quantity`, `status`, `used_at`, `idempotency_key`(255), `user_id`, 취소 시각·취소자·사유(255)                                          | `uq_usage_idempotency(user_id, idempotency_key)`, `idx_usage_ship_time(ship_id, used_at, id)`               |
| `tb_usage_lot_allocation` | `usage_id`, `lot_id`, `allocated_quantity`                                                                                                    | append-only. `uq_alloc(usage_id, lot_id)`, `idx_alloc_lot(lot_id)`                                          |

- `status`는 CHECK로 값을 제한한다. 로트 `ACTIVE`·`DISCARDED`, 사용 `ACTIVE`·`CANCELLED`. 입고·사용·분배 수량은 CHECK로 0 초과.
- `idx_lot_fefo`는 차감 대상 조회와 같은 조건의 부분 인덱스다: `(ship_id, medication_id, expiry_date, received_at, id) WHERE status = 'ACTIVE'`.

### 4. 초기 데이터
- 첫 관리자: 모든 환경에서 서버 시작 시 `CommandLineRunner`가 만듦.
    - `ADMIN` 역할의 계정이 이미 있으면 만들지 않음. 설정값(이메일 포함)을 바꿔도 기존 관리자에는 반영되지 않음.
    - 계정 정보는 `shipmed.initial-admin`(`login-id`, `name`, `password`, `email`). prod는 환경변수 `ADMIN_*`로만 받고, 값이 없으면 서버가 시작되지 않음. local, test는 각 프로파일 yaml의 전용 값.
- 로컬 전용 seed(`db/seed`): 선박 100척, 의무사관 계정, 실무형 샘플 데이터(`R__seed_z_sample_data.sql`). local 프로파일의 Flyway 경로에만 있어 prod에는 적용되지 않음.
    - repeatable 마이그레이션이라 버전 마이그레이션 뒤에, 설명 이름 순으로 실행된다. 샘플 데이터는 계정 seed 다음에 돌도록 이름을 z로 시작함.
    - 샘플의 날짜는 실행 시점(UTC 오늘) 기준이라 정상·임박·만료·폐기 로트가 섞인다. SHIP-098~100은 빈 선박. 목록마다 기본 크기(20)를 넘어 커서 이어 받기를 확인할 수 있음.
    - `officer_4`가 있으면 건너뜀. 바뀐 내용을 반영하려면 DB를 비우고 다시 만듦.

### 5. 스키마 변경 이력
- V2, V6: `idx_usage_ship_time`. V6에서 `(ship_id, used_at, id)`로 다시 만들어 사용 이력 커서 조건과 정렬을 인덱스로 처리(3.1).
- V3, V5: `tb_user.email`을 NULL 허용으로 추가하고, 모든 계정에 채운 뒤 별도 배포로 NOT NULL(확장 후 축소, decisions 부차 28번).
- V4: Spring Batch 메타데이터 테이블. `spring-batch-core`의 스키마를 그대로 옮기고 앱 기동 시 자동 생성은 끔.
- V7: 선박·약품 이름 유니크 인덱스(decisions 부차 33번). 이미 중복이 있으면 마이그레이션이 실패해 서버가 시작되지 않음.

---

## 2. 인증, 인가
- 역할별 권한과 권한 규칙은 `requirements.md` 2장.

### 1. 로그인
- 세션 기반 로그인. 로그인에 성공하면 세션 쿠키를 발급하고, 이후 요청의 사용자는 세션에서 꺼냄.
- 로그인, 로그아웃은 Security 필터가 아니라 컨트롤러에서 처리.
    - 로그인: `AuthenticationManager`로 인증하고, 기존 세션이 있으면 ID를 교체(세션 고정 방지)한 뒤 `SecurityContext`를 세션에 저장. 인증 실패는 `LOGIN_FAILED`로 변환.
    - 로그아웃: 기본 `LogoutFilter`를 끄고 컨트롤러에서 세션을 무효화.
- 세션의 principal(`CustomUserDetails`)에는 엔티티 대신 `userId`, `loginId`, `role`, `shipId` 값만 담음.
- 비밀번호는 해시로 저장. 인증이 끝나면 principal의 해시를 지워 세션에 남기지 않음.
- CSRF: `/api/**`에 켬. 세션 쿠키는 `HttpOnly`, `SameSite=Lax`로 발급. 화면 쪽 처리는 6.2.
    - 토큰 저장은 `CookieCsrfTokenRepository`(`XSRF-TOKEN` 쿠키, JS가 읽을 수 있음), 검증은 `csrf.spa()`. `X-XSRF-TOKEN` 헤더로 보냄.
    - 토큰은 처음 읽을 때 만들어지므로(지연 로딩), `CsrfFilter` 뒤에 모든 요청에서 토큰을 읽는 필터를 두어 쿠키가 첫 응답부터 내려가게 함. 401·403 응답에도 실림.
    - 로그인 성공: 컨트롤러에서 로그인하므로 `CsrfAuthenticationStrategy`를 직접 호출해 토큰을 새로 발급하고, 응답에 쿠키가 실리도록 한 번 읽음. 쿠키 저장소는 쿠키 값과 헤더 값이 같은지만 보므로 로그인 전 토큰은 거부됨. 다른 사이트는 쿠키 값을 읽을 수 없어 맞는 헤더를 만들 수 없음.
    - 로그아웃: 토큰을 지우지 않고 새 토큰으로 바꿈. 지우기만 하면 로그인 화면에서 쿠키를 다시 받을 요청이 없어 다음 로그인 요청이 토큰 없이 나가 403이 됨.

### 2. 권한 판정 순서
- 로그인(401) → 역할(403) → 소속 선박(403) → 형식 검증(400) → 대상 존재(404) → 규칙 검증(400) → 비즈니스 규칙(409).
    - 쓰기 요청의 CSRF 판정(403)은 이 순서보다 앞. `CsrfFilter`가 인가 필터보다 먼저 돌므로, 세션 없이 토큰 없이 보낸 쓰기 요청은 401이 아니라 403.
    - 의무사관이 존재하지 않는 `shipId`로 요청하면 소속 선박 판정에서 403. 다른 선박의 존재 여부를 드러내지 않음.
    - 관리자는 소속 선박 판정이 없으므로 존재하지 않는 `shipId`에 404. 본문 형식도 틀렸으면 400이 먼저.
    - 사용 취소의 본인 기록 판정(403)은 대상을 조회해야 하므로 대상 존재(404) 다음에 한다(4.2).
- 판정 위치:
    - 로그인, 역할: 보안 필터(`authorizeHttpRequests`).
    - 소속 선박: `ShipAccessInterceptor`(`HandlerInterceptor`의 `preHandle`). `@Valid`는 컨트롤러 인자를 만들 때 실행되므로 서비스나 `@PreAuthorize`에서 판정하면 400이 403보다 먼저 나감.
        - `/api/ships/{shipId}/**` 중 컨트롤러에 매핑된 요청만 판정하며, 없는 경로는 404. 인터셉터가 경로 변수 이름으로 값을 읽으므로 선박 API의 경로 변수는 `shipId`로 통일.
    - 형식 검증: 컨트롤러의 `@Valid` 등. 필수값 누락, 길이 초과, 비밀번호 규칙, 계정의 역할과 `shipId` 조합, 수량 0/음수, 잘못된 JSON, `Idempotency-Key` 형식, `cursor` 형식·`size` 범위.
    - 대상 존재, 규칙 검증, 비즈니스 규칙: 서비스. 규칙 검증은 `EXPIRED_ON_ARRIVAL`, `RECEIVED_AT_IN_FUTURE`처럼 `Clock`이나 도메인 규칙이 필요한 것.

## 3. API 설계
### 1. 엔드포인트 요약
- 모든 API 경로는 `/api`로 시작한다. 사용자는 세션으로 식별한다.
- 쓰기 요청(POST·PUT·PATCH, 로그인 포함)은 `XSRF-TOKEN` 쿠키 값을 `X-XSRF-TOKEN` 헤더에 담아 보냄(2.1).
- 엔드포인트별 오류 조건은 `requirements.md` 4장, 오류 코드는 3.3.

| 메서드 | 경로                                              | 기능                   | 권한                        |
|--------|---------------------------------------------------|------------------------|-----------------------------|
| POST   | `/api/auth/login`                                 | 로그인                 | 누구나                      |
| POST   | `/api/auth/logout`                                | 로그아웃               | 로그인                      |
| GET    | `/api/auth/me`                                    | 현재 사용자            | 로그인                      |
| POST   | `/api/users`                                      | 계정 등록              | 관리자                      |
| GET    | `/api/users`                                      | 계정 목록              | 관리자                      |
| PATCH  | `/api/users/{userId}/email`                       | 계정 이메일 수정       | 관리자                      |
| POST   | `/api/ships`                                      | 선박 등록              | 관리자                      |
| GET    | `/api/ships`                                      | 선박 목록              | 로그인                      |
| POST   | `/api/medications`                                | 약품 등록              | 관리자                      |
| GET    | `/api/medications`                                | 약품 목록              | 로그인                      |
| PUT    | `/api/ships/{shipId}/requirements/{medicationId}` | 비치 기준 설정(upsert) | 관리자                      |
| GET    | `/api/ships/{shipId}/requirements`                | 비치 기준 목록         | 관리자, 의무사관(소속 선박) |
| POST   | `/api/ships/{shipId}/lots`                        | 재고 입고              | 의무사관                    |
| POST   | `/api/ships/{shipId}/usages`                      | 약품 사용 (FEFO 차감)  | 의무사관                    |
| POST   | `/api/usages/{usageId}/cancellation`              | 사용 취소 (로트 복원)  | 의무사관(본인 기록)         |
| GET    | `/api/ships/{shipId}/inventory`                   | 재고 현황              | 관리자, 의무사관(소속 선박) |
| GET    | `/api/ships/{shipId}/lots`                        | 로트 목록              | 관리자, 의무사관(소속 선박) |
| POST   | `/api/ships/{shipId}/lots/{lotId}/disposal`       | 로트 폐기              | 의무사관                    |
| GET    | `/api/ships/{shipId}/usages`                      | 사용 이력              | 관리자, 의무사관(소속 선박) |

**목록 조회 공통**

재고 현황을 뺀 GET 목록 6개는 같은 커서 응답을 쓴다. 값의 범위와 기본값은 `requirements.md` 4장.

```markdown
요청: ?cursor=&size=20  // cursor는 앞 응답의 nextCursor. 생략하거나 비우면 처음부터
200:  { content:[ ... ], nextCursor, hasNext }  // 마지막이면 nextCursor:null, hasNext:false
```

| 목록                             | 정렬 키(커서 내용)                       | 다음 행 조건                                 |
|----------------------------------|------------------------------------------|----------------------------------------------|
| 계정, 선박, 약품, 비치 기준      | `id` 오름차순 `{ id }`                   | `id > ?`                                     |
| 로트                             | FEFO `{ expiryDate, receivedAt, id }`    | `(expiry_date, received_at, id) > (?, ?, ?)` |
| 사용 이력                        | `used_at`·`id` 내림차순 `{ usedAt, id }` | `(used_at, id) < (?, ?)`                     |

- 커서는 마지막 행의 정렬 키를 JSON으로 만들어 Base64url(패딩 없음)로 감싼 문자열이다. 서명·암호화는 하지 않는다. 조작해도 선박 범위는 경로의 `shipId`로 따로 거르므로 권한 밖 데이터는 나오지 않는다.
- 시각은 ISO-8601 문자열로 넣고 마이크로초까지 자르지 않는다. 자르면 같은 시각 행의 경계에서 행이 빠지거나 두 번 나온다.
- `size + 1`개를 조회해 넘치면 `hasNext:true`로 두고 마지막 한 개를 버린다. 전체 건수는 세지 않는다.
- 필터는 커서에 넣지 않는다. 정렬 키 모양이 같은 목록(`{ id }`)끼리의 커서도 구분하지 않는다.
- 로트 목록과 사용 이력은 선택 필터와 조인이 있어 MyBatis로, 나머지는 JPA로 조회한다. 다음 행 조건은 PostgreSQL 행 비교로 쓴다. 비치 기준 목록은 약품 이름을 fetch join으로 가져와 N+1을 막는다.
- `cursor`, `size`는 `CursorQuery`(`@Valid @ModelAttribute`)로 받고, 응답은 `CursorResponse`로 한다. 커서 해석은 형식 검증(400)이라 컨트롤러가 서비스를 부르기 전에 하고, 깨졌거나 키·타입이 틀리면 `INVALID_INPUT`(`fieldErrors.cursor`).

### 2. 요청, 응답
| API            | 요청                                                             | 성공 응답                                                                                                                                                                                      |
|----------------|------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| 로그인         | `{ loginId, password }`                                          | `{ userId, loginId, role, shipId }` + 세션 쿠키                                                                                                                                                |
| 현재 사용자    |                                                                  | 로그인 응답과 같음. 세션의 principal에서 꺼냄                                                                                                                                                  |
| 계정 등록      | `{ loginId, name, password, role, shipId, email }`               | `{ id, loginId, name, role, shipId, email }`. 목록·이메일 수정(`{ email }`)도 같은 형식                                                                                                        |
| 선박 등록      | `{ name }`                                                       | `{ id, name }`                                                                                                                                                                                 |
| 약품 등록      | `{ name, category, unit }`                                       | `{ id, name, category, unit }`                                                                                                                                                                 |
| 비치 기준 설정 | `{ minQuantity }`                                                | `{ shipId, medicationId, minQuantity }`. 목록은 `{ medicationId, medicationName, minQuantity }`                                                                                                |
| 입고           | `{ medicationId, lotNumber, quantity, expiryDate, receivedAt }`  | `{ lotId, initialQuantity, remainingQuantity, expiryDate, receivedAt, status }`                                                                                                                |
| 사용           | 헤더 `Idempotency-Key`(100자 이하), `{ medicationId, quantity }` | `{ usageId, quantity, status, usedAt, allocations:[ {lotId, quantity} ] }`. 멱등 재요청은 200으로 현재 상태                                                                                    |
| 사용 취소      | `{ reason }`(255자 이하)                                         | `{ usageId, status, cancelledAt, cancelledBy, restored:[ {lotId, quantity} ] }`                                                                                                                |
| 로트 폐기      | `{ reason }`(255자 이하)                                         | `{ lotId, status, discardedAt, discardedBy, discardedReason }`                                                                                                                                 |
| 로트 목록      | `?medicationId=&status=` + 커서                                  | `{ lotId, medicationId, medicationName, unit, lotNumber, initialQuantity, remainingQuantity, expiryDate, expired, status, receivedAt, receivedBy, discardedAt, discardedBy, discardedReason }` |
| 사용 이력      | `?from=&to=&medicationId=&status=` + 커서                        | `{ usageId, medicationId, medicationName, unit, quantity, status, usedAt, userId, userName, cancelledAt, cancelledBy, cancelReason, allocations:[ {lotId, lotNumber, quantity} ] }`            |
| 재고 현황      |                                                                  | 약품별 `{ medicationId, medicationName, unit, available, requirementSet, minQuantity, shortage, expiringSoon:[...], expired:[...] }`. 로트는 `{ lotId, lotNumber, quantity, expiryDate }`      |

- `receivedAt`은 오프셋을 포함한 ISO-8601(예: `2026-07-22T09:00:00Z`). `receivedBy`, `discardedBy`, `cancelledBy`, `userName`은 사용자 `name`. `expired`는 조회 시점(`Clock`)에 계산.
- 계정:
    - 이메일은 `@NotBlank`, `@Email`, `@Size(max=100)`로 검증하고, 서비스에서 앞뒤 공백을 지우고 소문자로 바꿔 저장·비교한다.
    - 비밀번호 규칙은 `@Pattern` 하나로, 계정 등록에만 적용한다(첫 관리자 설정값·로그인 요청 제외). 허용 문자가 ASCII라 20자는 BCrypt 상한 72바이트를 넘지 않는다.
    - `role`과 `shipId` 조합 위반의 `fieldErrors` 키는 `shipMatchingRole`. 잘못된 `role` 값은 JSON 변환 실패라 `fieldErrors` 없이 `INVALID_INPUT`.
- 사용 이력: `from`·`to`는 `used_at >= from 00:00Z AND used_at < (to + 1일) 00:00Z`. 기록 `size + 1`개를 먼저 조회하고, 그 기록들의 allocation을 `usage_id IN (...)` 한 번으로 조회해 합친다. 한 쿼리로 조인하면 목록이 allocation 행 기준으로 잘리기 때문.
- 재고 현황:
    - 대상 약품은 그 배의 (비치 기준이 있는 약품 ∪ 로트가 있는 약품). 기준이 없으면 `requirementSet:false`, `minQuantity:null`, `shortage:null`.
    - 약품은 `medicationId` 오름차순, `expiringSoon`·`expired`는 FEFO 순. `expired`(폐기 대상)는 임박 로트와 같은 방식으로 따로 조회해 약품별로 붙이고, 조건만 `expiry_date < 오늘`로 다르다.

### 3. 공통 에러 응답
- 모든 에러 응답은 `error`(코드 문자열)와 `message`(기본 메시지)를 가진다. 추가 정보는 최상위 필드로 둔다(예: `INSUFFICIENT_STOCK`의 `requested`, `available`).
- 검증 실패의 필드별 오류만 요청 필드 이름과 겹치지 않도록 `fieldErrors`로 묶는다. 헤더 제약 위반(`Idempotency-Key` 빈 값·100자 초과)도 헤더 이름을 키로 묶고, 헤더가 아예 없으면 `fieldErrors` 없이 응답한다.
- `fieldErrors`의 타입 변환 실패(`size=abc` 등)에는 내부 타입 정보가 드러나지 않도록 일반 문구를 넣는다. 500 응답에는 예외 메시지나 클래스 이름을 넣지 않고 서버 로그에 남긴다.
- `error` 값은 `ErrorCode` enum 이름이다. 클라이언트가 분기에 쓰므로 공개한 뒤에는 이름을 바꾸지 않는다.

```markdown
{ error:"INSUFFICIENT_STOCK", message, requested, available }
{ error:"INVALID_INPUT", message, fieldErrors:{ receivedAt:"..." } }
```

| 상태 | `error`                                                                                                 | 발생 조건                                                                   |
|------|---------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------|
| 400  | `INVALID_INPUT`                                                                                         | 검증 실패, 잘못된 JSON·타입, 필수 파라미터 누락                             |
| 400  | `EXPIRED_ON_ARRIVAL`, `RECEIVED_AT_IN_FUTURE`                                                           | 입고 규칙 위반                                                              |
| 401  | `UNAUTHORIZED`, `LOGIN_FAILED`                                                                          | 로그인하지 않은 요청, 로그인 ID 또는 비밀번호 불일치(없는 계정도 같은 응답) |
| 403  | `ACCESS_DENIED`                                                                                         | 역할에 없는 기능, 소속이 아닌 선박, 남의 기록 취소, CSRF 토큰 없음·불일치   |
| 404  | `SHIP_NOT_FOUND`, `MEDICATION_NOT_FOUND`, `USER_NOT_FOUND`, `LOT_NOT_FOUND`, `USAGE_NOT_FOUND`          | 없는 대상                                                                   |
| 404  | `RESOURCE_NOT_FOUND`                                                                                    | 없는 경로                                                                   |
| 405  | `METHOD_NOT_ALLOWED`                                                                                    | 지원하지 않는 HTTP 메서드                                                   |
| 409  | `INSUFFICIENT_STOCK`, `IDEMPOTENCY_KEY_REUSED`                                                          | 재고 부족, 같은 키로 다른 요청                                              |
| 409  | `DUPLICATE_LOGIN_ID`, `DUPLICATE_EMAIL`, `DUPLICATE_SHIP_NAME`, `DUPLICATE_MEDICATION`, `DUPLICATE_LOT` | 중복 등록                                                                   |
| 409  | `REQUIREMENT_CONFLICT`                                                                                  | 비치 기준 신규 요청이 겹침                                                  |
| 409  | `LOCK_TIMEOUT`                                                                                          | 다른 요청이 잠근 행을 3초 넘게 기다림                                       |
| 500  | `INTERNAL_SERVER_ERROR`                                                                                 | 처리되지 않은 예외                                                          |

- 그 밖의 4xx(415 등)는 상태 코드를 유지하고 `error`는 `INVALID_INPUT`으로 응답한다.
- 처리 위치는 `GlobalExceptionHandler`(`@RestControllerAdvice`)다. 보안 필터에서 거부된 요청은 여기를 거치지 않으므로, 미로그인 401은 `CustomAuthenticationEntryPoint`가, 역할 위반 403은 `CustomAccessDeniedHandler`가 같은 형식으로 직접 응답한다. 소속 선박 403은 인터셉터가 `BusinessException`을 던져 `GlobalExceptionHandler`가 처리한다.

---

## 4. 핵심 비즈니스 로직
### 1. FEFO 차감
```markdown
함수 사용기록(ship_id, medication_id, user_id, 요청수량 Q, idempotency_key):
트랜잭션 시작:

    # 시작 전. 약품 존재 확인 (2.2 판정 순서: 404가 409보다 먼저)
    IF medication_id 가 tb_medication 에 없음:
        404 {MEDICATION_NOT_FOUND}; 종료

    # 0. 멱등성 체크
    IF (현재 사용자.id, idempotency_key) 가 tb_usage_record 에 존재:
        IF 기존 기록의 (ship_id, medication_id, total_quantity) != 요청값:
            409 {IDEMPOTENCY_KEY_REUSED}; 종료
        기존 사용기록 그대로 반환(200); 종료

    # 1. 가용 로트 조회 + 잠금 (id 순으로 잠가 취소 경로와 순서 일치 → 데드락 예방;
    #    취소 경로(4.2)도 id ASC로 잠근다. WHERE 조건은 READ COMMITTED에서
    #    락 대기 후 최신 커밋 값으로 재검증되므로 별도 재조회 불필요)
    가용로트 = SELECT * FROM tb_stock_lot
      WHERE ship_id=? AND medication_id=?
      AND status='ACTIVE' AND expiry_date >= 오늘(UTC) AND remaining_quantity > 0
      ORDER BY id ASC
      FOR UPDATE

    # 1-1. 잠금 뒤 멱등성 재확인
    #    같은 키 요청이 먼저 로트를 잠갔다면 1단계에서 그 커밋을 기다린 상태.
    #    READ COMMITTED라 새 조회에 먼저 커밋된 기록이 보임. 재확인하지 않으면
    #    먼저 커밋한 요청이 재고를 소진했을 때 3단계에서 409 {INSUFFICIENT_STOCK}가 나감.
    IF (현재 사용자.id, idempotency_key) 가 tb_usage_record 에 존재:
        0단계와 같은 규칙으로 200 또는 409 {IDEMPOTENCY_KEY_REUSED}; 종료

    # 2. 잠근 결과를 FEFO 순으로 재정렬 (잠금 순서와 차감 순서는 별개)
    가용로트 = 가용로트.정렬(expiry_date ASC, received_at ASC, id ASC)

    # 3. 재고 충분한지 검사 (전부 거부 + 가용량 안내)
    가용합계 = 가용로트.remaining_quantity 총합
    IF 가용합계 < Q:
        롤백 → 409 {INSUFFICIENT_STOCK, requested:Q, available:가용합계}; 종료

    # 4. 앞에서부터 차감하며 분배 기록
    남은요청 = Q; 분배목록 = []
    FOR 로트 IN 가용로트:
        IF 남은요청 == 0: break
        차감량 = min(로트.remaining_quantity, 남은요청)
        로트.remaining_quantity -= 차감량
        분배목록.추가(로트.id, 차감량); 남은요청 -= 차감량

    # 5. 사용기록 + 분배내역 저장
    사용기록 = INSERT tb_usage_record(..., user_id=현재 사용자.id, total_quantity=Q, status='ACTIVE', used_at=now(), idempotency_key=?)
    FOR (로트id, 차감량) IN 분배목록:
        INSERT tb_usage_lot_allocation(usage_id=사용기록.id, lot_id=로트id, allocated_quantity=차감량)

커밋 → 201 반환

# 6. 같은 키 동시 요청 (0단계와 1-1단계를 둘 다 통과한 경우. 마지막 방어)
#    두 번째 요청은 5단계 INSERT에서 첫 번째 커밋을 기다린 뒤 uq_usage_idempotency 위반.
#    PostgreSQL은 이 트랜잭션을 중단시키므로 같은 트랜잭션에서 조회할 수 없음.
ON uq_usage_idempotency 위반:
    롤백 (차감도 함께 취소됨)
    새 트랜잭션에서 (현재 사용자.id, idempotency_key)로 기존 기록 조회
    → 0단계와 같은 규칙으로 200 또는 409 {IDEMPOTENCY_KEY_REUSED}
```

### 2. 취소 복원
```markdown
함수 사용취소(usage_id, 현재사용자, reason):
트랜잭션 시작:

    # 0. 대상 조회 + 잠금 + 본인 확인 + 이중취소 방어
    사용기록 = SELECT * FROM tb_usage_record WHERE id=usage_id FOR UPDATE
    IF 없음: 롤백 → 404
    IF 사용기록.user_id != 현재사용자.id: 롤백 -> 403
    IF status == 'CANCELLED': 기존 결과 반환; 종료

    # 1. 분배내역 조회 + 로트 잠금(id 오름차순)
    분배목록 = SELECT * FROM tb_usage_lot_allocation WHERE usage_id=?
    관련 로트를 id ASC 순으로 FOR UPDATE

    # 2. 원래 로트로 정확히 복원 (만료·폐기됐어도 복원, 가용 판정은 조회가)
    FOR (lot_id, 차감량) IN 분배목록:
        로트.remaining_quantity += 차감량

    # 3. 상태 전이 (삭제 아님, 분배내역은 보존)
    사용기록.status='CANCELLED'; cancelled_at=now(); cancelled_by=현재사용자.id; cancel_reason=?

커밋 → 200 반환
```

### 3. 로트 폐기
```markdown
함수 로트폐기(ship_id, lot_id, 현재사용자, reason):
트랜잭션 시작:

    # 0. 대상 조회 + 잠금. 경로의 선박에 속한 로트만 찾음
    로트 = SELECT * FROM tb_stock_lot WHERE id=lot_id AND ship_id=ship_id FOR UPDATE
    IF 없음: 롤백 → 404 LOT_NOT_FOUND

    # 1. 이중 폐기 방어
    IF status == 'DISCARDED': 기존 결과 반환; 종료

    # 2. 상태 전이 (잔량은 그대로, 삭제 아님)
    로트.status='DISCARDED'; discarded_at=now(Clock); discarded_by=현재사용자.id; discarded_reason=?

커밋 → 200 반환
```

### 4. 만료·임박 알림 배치
- 동작 기준은 `requirements.md` 3장. Spring Batch의 Job 하나(`expiryNotificationJob`), tasklet Step 하나.
- 스케줄러가 매일 00:05 UTC(`@Scheduled(cron = "0 5 0 * * *", zone = "UTC")`)에 `JobOperator`로 실행하고, Job 파라미터로 오늘 날짜(`Clock`, UTC)를 넘긴다.
    - 같은 날짜로 다시 실행하면 이미 완료된 JobInstance라 실행되지 않아, 하루 한 통이 보장된다. 실패한 실행은 같은 날짜로 다시 실행할 수 있다.
    - test 프로파일은 스케줄러를 끈다(`shipmed.notification.scheduler-enabled: false`). 테스트는 Job을 직접 실행한다.

```markdown
함수 알림Tasklet(today):
    대상 = SELECT 선박별 로트
              WHERE status='ACTIVE' AND remaining_quantity > 0
                AND (expiry_date < today                              # 폐기 대상
                     OR expiry_date IN (today + 30일, today + 7일))   # 임박 D-30·D-7
           ORDER BY ship_id, FEFO
    의무사관 = SELECT role='MEDICAL_OFFICER' AND ship_id IN (대상의 선박)

    FOR 의무사관 IN 의무사관:
        메일 = 선박, 폐기 대상 목록, 임박 목록(D-30·D-7 표시)
        TRY 발송 CATCH: ERROR 로그; 다음 의무사관  # 한 명 실패가 나머지를 막지 않음
    보낸 수·실패 수를 로그로 남김
```

- 조회는 MyBatis 쿼리 하나로 한다(로트 + 약품 이름). 대상 로트가 없는 선박의 의무사관은 조회하지 않는다.
- 발송 실패가 있어도 Step은 성공으로 끝낸다. 실패로 끝내면 같은 날 재실행 때 이미 받은 사람에게 다시 보내기 때문. 실패는 로그로 확인한다.
- 메일은 `JavaMailSender`로 보내는 텍스트 메일. 제목 `[shipmed] 선박 {이름} 폐기 대상 N건, 임박 M건`.
- 발송 설정
    - prod: Gmail SMTP(`smtp.gmail.com:587`, STARTTLS). 계정과 앱 비밀번호는 환경변수 `MAIL_USERNAME`, `MAIL_PASSWORD`로만 받는다. 보내는 주소는 `MAIL_USERNAME`.
    - local: docker compose의 Mailpit(가짜 SMTP 서버, `localhost:1025`)으로 보낸다. 메일은 밖으로 나가지 않고 웹 화면(`http://localhost:8025`)에서 확인한다.
    - test: `JavaMailSender`를 mock으로 바꿔 보낸 내용을 검증한다.

---

## 5. 동시성, 정합성 전략
- 차감, 복원 대상 로트를 `SELECT ... FOR UPDATE`로 잠근 뒤 트랜잭션 안에서 처리한다.
- 락 대기는 Hikari `connection-init-sql`(`SET lock_timeout = '3s'`)로 모든 커넥션에 건다. 넘기면 PostgreSQL `55P03`이 `CannotAcquireLockException`으로 바뀌고, `GlobalExceptionHandler`가 `PessimisticLockingFailureException`을 409 `LOCK_TIMEOUT`으로 응답한다. 같은 풀을 쓰는 Flyway 마이그레이션과 알림 배치에도 적용된다.
- 사용 기록 요청은 `Idempotency-Key`로 식별하고 `UNIQUE(user_id, idempotency_key)`로 재시도 중복 차감을 차단한다.
- 로트 폐기는 로트 한 행만 잠그므로 차감·복원의 `id` 오름차순 잠금과 데드락이 생기지 않는다. 사용 차감이 폐기 중인 로트의 잠금을 기다렸다면, 잠금을 얻은 뒤 PostgreSQL이 `status='ACTIVE'` 조건을 다시 평가해 그 로트를 차감 대상에서 뺀다(READ COMMITTED).
- 같은 키 동시 요청은 로트 잠금 뒤 기존 기록을 다시 확인한다(4.1의 1-1단계). 그래도 UNIQUE 위반이 나면 롤백 후 새 트랜잭션에서 기존 기록을 조회해 반환한다(4.1의 6단계).
- 중복 등록(계정 `loginId`·이메일, 선박 이름, 약품 이름·단위)은 먼저 중복을 조회해 409로 응답한다. 동시 요청이 조회를 함께 통과하면 `saveAndFlush`에서 난 유니크 위반을 제약(인덱스) 이름으로 골라 같은 409로 바꾸고, 다른 제약 위반은 그대로 던진다. 위반 뒤 추가 쿼리 없이 롤백하므로 새 트랜잭션은 필요 없다.
- 비치 기준은 기존 행이 있으면 수정하고, 없으면 `saveAndFlush`로 저장한다. 신규 요청이 겹쳐 `uq_requirement` 위반이 나면 409 `REQUIREMENT_CONFLICT`로 바꾼다.

---

## 6. 화면
- 화면 범위와 동작 기준은 `requirements.md` 6장.
- 같은 repo의 `frontend/`에 Vite + React + TypeScript로 만든다. 화면 컨트롤러 없이 기존 `/api`만 호출한다.
- 스타일은 Tailwind CSS로 입힌다. 카드·표·배지·버튼·입력은 `components/styles.ts`(클래스)와 `components/ui.tsx`(컴포넌트)에 모아 화면이 같은 모양을 쓴다. 화면 데이터는 페이지에서 `useEffect`로 불러오고, 서버 데이터 라이브러리는 쓰지 않는다. 화면끼리 공유하는 상태는 로그인 사용자(Context)뿐이다.
- API 경로와 응답 타입은 도메인별 모듈(`api/auth.ts`, `api/inventory.ts` …)에 두고, 페이지는 경로 문자열을 직접 쓰지 않는다.

### 1. 화면 경로
- 화면 경로는 API 경로에서 `/api`를 뺀 구조를 따른다. 목록 화면에 등록 폼을 함께 둔다.

| 경로                           | 화면                               | 권한                                      |
|--------------------------------|------------------------------------|-------------------------------------------|
| `/login`                       | 로그인                             | 누구나                                    |
| `/`                            | 역할별 첫 화면으로 이동            | 로그인                                    |
| `/users`                       | 계정 목록·등록·이메일 수정         | 관리자                                    |
| `/ships`                       | 선박 목록·등록                     | 목록 로그인, 등록 관리자                  |
| `/medications`                 | 약품 목록·등록                     | 목록 로그인, 등록 관리자                  |
| `/ships/{shipId}/requirements` | 비치 기준 목록·설정                | 목록 관리자·의무사관(소속), 설정 관리자   |
| `/ships/{shipId}/lots`         | 입고                               | 의무사관                                  |
| `/ships/{shipId}/usages`       | 사용 · 사용 이력(기록, 상세, 취소) | 기록 의무사관, 이력 관리자·의무사관(소속) |
| `/ships/{shipId}/inventory`    | 재고 현황                          | 관리자, 의무사관(소속 선박)               |
| `/ships/{shipId}/lots/list`    | 로트 목록(폐기)                    | 관리자, 의무사관(소속 선박)               |

- 로트 목록은 입고 화면 경로와 겹치지 않게 하위 경로에 둔다.
- 관리자는 선박 목록의 선박 이름으로 그 선박의 재고 현황에 들어가고, 재고 현황의 링크로 로트 목록·사용 이력에 들어간다. 관리자의 사용 이력 화면에는 기록 폼이 없다. 의무사관은 메뉴로 들어간다.
- 재고 현황 화면의 폐기 대상 링크는 역할과 상관없이 그 선박의 로트 목록으로 보낸다. 폐기 폼은 의무사관에게만 보인다.
- 사용 이력의 상세는 URL이 아니라 화면 상태로 고르고, 이미 받은 목록에서 꺼내 그린다. 새로고침으로 목록이 처음부터 다시 그려지면 고른 기록이 없을 수 있기 때문. 상세는 고른 행 바로 아래에 펼친다. 무한 스크롤에서는 목록 끝에 닿을 수 없기 때문. 사용 기록 한 건을 읽는 API는 만들지 않는다.
- 계정의 소속 선박과 비치 기준의 약품은 ID를 숫자로 입력한다. 선택 목록은 한 번에 받는 목록 크기(최대 100) 때문에 전체를 담지 못한다.

### 2. 서빙, 보안
- Spring은 빌드 결과를 정적 파일로 서빙한다(`classpath:/static/`). 파일이 아닌 요청(점이 없는 경로)은 `index.html`로 보내 새로고침·주소 직접 입력에도 React 라우터가 화면을 고르게 한다.
    - `/api/**`, `/actuator/**`는 `index.html`로 보내지 않는다. 없는 API 경로가 200 HTML이 아니라 JSON 404로 응답해야 하기 때문(6.3).
- 보안 필터는 하나로 두고, `/api/**`·`/actuator/**`가 아닌 경로는 누구나 접근하게 둔다. 화면 껍데기에는 데이터가 없고, 데이터는 `/api`가 권한을 판정한다(2장). `/actuator/**`는 `health`만 열고 나머지는 지금처럼 로그인이 필요하다.
- 미로그인·권한 없음 응답은 모두 JSON(`CustomAuthenticationEntryPoint`, `CustomAccessDeniedHandler`)이다. 화면용 로그인 이동·오류 화면은 서버에 두지 않는다.
- 화면의 미로그인·역할 판정은 React가 `/api/auth/me` 결과로 한다. 소속 선박 판정은 API 응답(403)으로 한다.
- 앱이 시작하면 `GET /api/auth/me`를 부른다. 200이면 사용자를 상태로 들고 역할별 메뉴를 그리고, 401이면 로그인 화면으로 간다. 이 요청으로 `XSRF-TOKEN` 쿠키도 받는다(2.1).
- 쓰기 요청은 매번 `XSRF-TOKEN` 쿠키를 읽어 `X-XSRF-TOKEN` 헤더에 담는다. 로그인 뒤 토큰이 바뀌므로 값을 저장해 두지 않는다.
- API 호출은 한 곳(`fetch` 래퍼)에 모아 헤더, JSON 변환, 401 처리(로그인 화면으로 이동)를 한다. 요청마다 다른 헤더(`Idempotency-Key`)는 래퍼의 인자로 넘긴다.

### 3. 오류 처리
- 400 `fieldErrors`는 필드 옆에, 규칙 검증(400)과 409는 입력 화면에 메시지로 보여 준다. 409 추가 필드(재고 부족의 가용 수량 등)는 화면이 받아 표시한다.
- 403·404 응답과 라우터에 없는 경로는 오류 화면을 그린다.
- 목록 필터 값 오류(400)는 오류 화면이 아니라 필터 폼에 메시지로 보여 준다. 필터를 고칠 폼이 같은 화면에 있기 때문.
- 서버 쪽 HTML 오류 화면은 두지 않는다. 오류는 `GlobalExceptionHandler`가 JSON으로 응답한다.
    - `GlobalExceptionHandler`의 적용 대상을 `@RestController`로 좁히지 않는다. 없는 경로의 `NoResourceFoundException`은 컨트롤러 밖에서 나므로, 좁히면 `/api`의 404 `RESOURCE_NOT_FOUND` 응답이 사라진다.

### 4. 제출 처리
- 화면 안에서 상태를 바꾸거나 라우터로 이동한다.
- 폐기, 이메일 수정, 이력 화면의 취소는 응답으로 목록의 그 행만 바꾼다. 폐기 응답(`status`, `discardedAt`, `discardedBy`, `discardedReason`), 취소 응답(`status`, `cancelledAt`, `cancelledBy`)과 보낸 사유를 행에 덮고, 이메일 수정은 응답 `UserDto`로 행을 바꾼다. 목록을 다시 조회하지 않으므로 필터와 맞지 않게 된 행(예: 정상 로트만 보는 중 폐기)도 화면에 남는다.
- 등록과 비치 기준 설정은 성공하면 폼을 비우고 목록을 처음부터 다시 조회한다. 입고는 입고 화면에 남아 약품 ID만 남기고 폼을 비운 뒤 완료 메시지를 보여 준다.
- 입고 폼의 유효기한은 `date`, 입고 시각은 `datetime-local` 입력(분 단위)으로 받고 입고 시각은 UTC로 본다.
- 사용 폼은 화면을 열 때 `crypto.randomUUID()`로 `Idempotency-Key`를 만들고, 같은 제출을 다시 보낼 때 같은 키를 쓴다. 성공하거나 입력을 바꾸면 새 키를 만든다.
- 사용에 성공하면 이력을 처음부터 다시 조회하고 새 기록(응답의 `usageId`)을 고른 상태로 둔다. 등록 응답(`UsageDto`)에는 약품 이름·기록자·로트 번호가 없어 응답만으로 이력 행을 만들 수 없기 때문. 새 기록이 필터(기간·약품·상태)와 맞지 않으면 필터 쿼리를 지운다. 기간은 응답 `usedAt`의 UTC 날짜로 비교한다.

### 5. 목록
- 커서 응답(3.1)으로 무한 스크롤한다. 목록 끝이 보이면 `nextCursor`로 다음 목록을 받아 붙이고, `hasNext:false`면 멈춘다. 필터가 바뀌면 목록을 비우고 처음부터 조회한다.
- 목록 끝은 `IntersectionObserver`로 알아채고, 목록 6개가 같은 훅(목록·다음 커서·로딩 상태)을 쓴다.
- 재고 현황의 보기 선택(전체·기준 미달·유효기한 임박)도 URL 쿼리(`view=shortage|expiring`)에 두지만, 재고 현황은 커서 목록이 아니라서 받은 응답을 화면에서 거른다. 부족은 `shortage:true`, 임박은 `expiringSoon`이 있는 약품. API는 바꾸지 않는다.
- 입고 화면 옆 로트 목록은 `GET /api/ships/{shipId}/lots?medicationId=`를 같은 무한 스크롤 훅으로 받는다. 약품 ID가 비어 있으면 부르지 않고, 입고에 성공하면 처음부터 다시 받는다. 임박 표시는 하지 않는다. 로트 목록 응답에 임박 여부가 없고, 화면에서 30일을 계산하면 서버 `Clock` 기준 판정(3장)과 어긋날 수 있기 때문.
- 필터는 URL 쿼리(`useSearchParams`)에 두고, 필터 폼을 제출하면 쿼리를 바꾼다. 쿼리가 바뀌면 처음부터 조회한다. `nextCursor`는 쿼리에 넣지 않는다.

### 6. 개발, 빌드, 배포
- 로컬 개발은 Vite dev server(5173)에서 하고, `/api` 요청은 proxy로 Spring(8080)에 넘긴다. 쿠키는 포트를 구분하지 않으므로 세션·CSRF 쿠키가 그대로 동작한다.
- 배포 이미지는 Dockerfile 멀티 스테이지로 만든다. node 단계에서 `frontend/`를 빌드하고, Gradle 단계는 그 결과를 `src/main/resources/static`에 복사해 둔 뒤 jar를 만든다. Gradle 빌드에는 node 작업을 넣지 않는다. 이미지 하나에 화면과 API가 함께 들어가 같은 출처가 된다. 복사 위치는 gitignore한다.
- 배포 환경은 없지만 배포한다고 가정하고, 로컬 컨테이너(`compose`의 `app`)로 같은 출처 동작을 확인한다.

### 7. E2E
- `frontend/e2e`에 Playwright로 둔다. 흐름은 `requirements.md` 6.3.
- 대상은 로컬 개발 환경(Vite dev server + `local` 프로파일 Spring)이다. seed의 의무사관 계정(`officer_1`)을 쓰기 위함. 로컬 컨테이너는 prod 프로파일이라 seed가 없다.
- DB를 되돌리지 않으므로 실행할 때마다 데이터가 쌓인다. seed에 약품이 없어 `local` 첫 관리자로 API에 로그인해 실행마다 새 약품을 만들고, 가용 수량을 0부터 확인한다. 로트 번호에 실행 시각을 붙여 중복(409)을 피하고, 유효기한은 실제 오늘 기준으로 계산한다(서버 `Clock`이 고정되지 않음).
- CI에서는 돌리지 않는다. PR을 올리기 전에 로컬에서 실행한다.
