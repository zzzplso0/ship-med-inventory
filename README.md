# shipmed [![CI](https://github.com/zzzplso0/ship-med-inventory-b/actions/workflows/ci.yaml/badge.svg)](https://github.com/zzzplso0/ship-med-inventory-b/actions/workflows/ci.yaml)
선박 의약품 재고 관리 시스템.  
선박별 약품 재고를 로트 단위로 관리하고, FEFO 차감·동시성 제어·멱등성을 보장한다.

<br/>

## 📌 프로젝트 개요
### 왜 만들었나
기업 기술면접의 설계 과제(선박 의약품 재고 관리)에서 출발했다. 과제는 코드 없이 설계 문서(spec, decisions)만 내는 것이었는데, 문서에 적은 결정이 실제로 맞는지 코드와 테스트로 확인하려고 직접 구현했다. 과제가 범위에서 뺀 인증·인가와 만료 알림 배치도 더해 배포까지 했다.

### 해결하려는 문제
선박은 해양노동협약(MLC 2006)에 따라 의약품을 의무적으로 비치해야 한다.
- 같은 약이라도 유효기한이 다른 로트가 섞여 있어, 어느 로트부터 쓰느냐에 따라 버리는 약이 달라진다.
- 여러 의무사관이 같은 약을 거의 동시에 기록할 수 있고, 한 번이라도 겹치면 재고가 틀어진다.
- 응답이 유실되거나 두 번 누르면 같은 사용 요청이 두 번 들어온다.
- 잘못 기록한 사용을 취소하면 차감했던 바로 그 로트로 돌아가야 한다.
- 재고가 0인 약도 비치 기준 미달로 보여야 하고, 만료된 약은 폐기할 때까지 눈에 띄어야 한다.

### 범위
관리자는 계정·선박·약품과 선박별 비치 기준을 관리하고, 의무사관은 소속 선박의 입고·사용·취소·폐기를 기록한다. 발주·단위 변환·선종별 필수 약품 목록은 범위 밖이다. 자세한 범위는 [requirements 1장](docs/requirements.md).

- 기간: 2026-11-01 ~ 2026-12-01
- 인원: 1명
- 역할: 설계, 문서화, 백엔드, 화면(React), 배포(NCP)

<br/>

## 🛠️ 아키텍처 · 기술 스택
```mermaid
flowchart LR
  B["브라우저<br/>React 19 · TypeScript · Vite"] -->|"세션 쿠키 + CSRF 토큰"| S["Spring Security<br/>권한 판정"]
  S --> C["Controller · Service<br/>Spring Boot 4 · Java 17"]
  C -->|"쓰기 · 단순 목록"| J["Spring Data JPA"]
  C -->|"재고 현황 집계"| M["MyBatis"]
  J --> D[("PostgreSQL 17<br/>Flyway")]
  M --> D
  T["Spring Batch<br/>매일 00:05 UTC"] -->|"만료·임박 로트 조회"| D
  T -->|"알림"| Mail["메일"]
```
- 화면은 빌드해 Spring이 같은 출처로 서빙한다. 그래서 JWT 없이 세션을 유지하고, API에도 CSRF 토큰을 쓴다.
- 테스트: JUnit 5, Testcontainers(실제 PostgreSQL), Playwright(E2E)
- 인프라: Docker, GitHub Actions(CI·배포), NCP

<br/>

## 🔍 핵심 기능
| 기능                  | 누가                        | 핵심 규칙                                                                                |
|-----------------------|-----------------------------|------------------------------------------------------------------------------------------|
| 입고                  | 의무사관                    | 로트(로트 번호, 수량, 유효기한) 단위로 입고. 같은 로트 번호는 409                        |
| 사용                  | 의무사관                    | 유효기한이 빠른 로트부터 차감(FEFO). 가용 재고가 모자라면 전부 거부하고 가용 수량을 알림 |
| 사용 취소             | 기록한 본인                 | 차감했던 로트로 그대로 복원. 기록은 지우지 않고 취소 상태로 남김                         |
| 재고 현황             | 관리자, 의무사관            | 약품별 가용 재고, 비치 기준 미달, 30일 안 임박, 폐기 대상(만료됐는데 잔량이 남은 로트)   |
| 로트 폐기 · 사용 이력 | 의무사관(폐기), 둘 다(조회) | 사유를 적어 폐기. 이력에서 로트별 차감 내역을 보고 취소                                  |
| 알림 메일             | 배치                        | 매일 00:05(UTC) 의무사관에게 폐기 대상과 D-30·D-7 임박 로트를 하루 한 통으로             |
| 관리                  | 관리자                      | 계정, 선박, 약품, 선박별 비치 기준(최소 수량)                                            |

<br/>

## 🧭 핵심 설계
<details>
<summary>동시 사용: 비관적 락 + CHECK 제약</summary>

- 문제: 두 사람이 같은 약을 동시에 쓰면 이중 차감이나 음수 재고가 생긴다.
- 선택: 차감할 로트를 `SELECT ... FOR UPDATE`로 잠그고, 잔량에 `CHECK >= 0`을 건다. 데드락을 막으려고 잠금은 항상 `id` 오름차순, 차감은 잠근 뒤 FEFO로 다시 정렬한다.
- 근거: 경합은 한 배 안에서만 드물게 일어나 블로킹 비용이 작고, 재시도가 필요한 낙관적 락보다 단순하다. [decisions 핵심 4번](docs/decisions.md)
- 검증: 두 의무사관이 동시에 사용하면 하나만 성공하고 다른 하나는 재고 부족(통합 테스트).

</details>

<details>
<summary>중복 요청: Idempotency Key</summary>

- 문제: 응답이 유실돼 다시 보내거나 두 번 누르면 재고가 두 번 빠진다.
- 선택: 사용 요청마다 `Idempotency-Key` 헤더를 필수로 받고, `UNIQUE(user_id, idempotency_key)`로 막는다. 같은 키는 기존 기록을 돌려주고, 같은 키에 내용이 다르면 409.
- 근거: 별도 키 테이블 없이 사용 기록에 키를 두고, 처리 전 확인과 UNIQUE 제약으로 이중 방어한다. [decisions 핵심 5번](docs/decisions.md)
- 검증: 같은 키로 동시에 두 번 보내면 한 번만 기록되고 다른 하나는 같은 기록을 받음(통합 테스트).

</details>

<details>
<summary>재고: 로트 잔량 저장과 결정적 FEFO</summary>

- 문제: 재고는 유효기한이 다른 여러 로트로 나뉘고, 한 번의 사용이 여러 로트에 걸친다.
- 선택: 로트마다 잔량을 저장하고 로트별 차감 내역(allocation)을 함께 남긴다. 차감 순서는 `expiry_date → received_at → id`로 하나로 정한다. 만료 여부는 저장하지 않고 조회할 때 계산한다.
- 근거: 잔량이 실제 컬럼이어야 잠그고 제약을 걸 수 있다. 순서가 유일해야 결과가 재현되고 취소가 꼬이지 않는다. [decisions 핵심 2·3번](docs/decisions.md)

</details>

<details>
<summary>취소: 삭제 대신 상태 전이</summary>

- 문제: 잘못 기록한 사용을 지우면 누가 언제 왜 고쳤는지가 사라진다.
- 선택: 상태를 `CANCELLED`로 바꾸고 취소 시각·취소자·사유를 남긴다. 복원은 차감 내역대로 원래 로트에 하고, 그 로트가 만료·폐기됐어도 그대로 복원한다.
- 근거: 감사 추적을 지키면서 이벤트 테이블 같은 복잡도는 피한다. [decisions 핵심 6번](docs/decisions.md)
- 검증: 두 로트에 걸친 사용을 두 번 취소해도 한 번만 복원(통합 테스트).

</details>

<details>
<summary>인증: 세션 + CSRF</summary>

- 문제: React 화면으로 바꾸면서 JWT로 갈지 정해야 했다.
- 선택: 화면을 Spring이 같은 출처로 서빙하고 세션을 유지한다. 브라우저가 쿠키로 API를 부르므로 `/api/**`에도 CSRF 토큰을 쓴다.
- 근거: 클라이언트가 브라우저 하나라 세션 쿠키로 충분하고, JWT는 토큰 보관·재발급·무효화를 새로 만들어야 한다. [decisions 핵심 8번, 부차 31번](docs/decisions.md)

</details>

<details>
<summary>목록: 정렬 키 커서</summary>

- 문제: 오프셋 페이지는 뒤로 갈수록 느려지고, 보는 중에 새 기록이 쌓이면 행이 밀려 빠지거나 두 번 나온다.
- 선택: 목록 6개를 마지막 행의 정렬 키로 만든 커서로 이어 받는다. 전체 건수와 이전 목록은 주지 않는다. 화면은 무한 스크롤.
- 근거: 정렬 키가 곧 다음 조건이라 서버가 저장할 상태가 없다. [decisions 부차 30번](docs/decisions.md)

</details>

<br/>

## 🗂️ ERD · 화면
<img width="2103" height="1201" alt="shipmed_erd" src="https://github.com/user-attachments/assets/3f2c09ca-d3b4-4198-a6e3-053faf48bd15" />
<img width="2558" height="1290" alt="shipmed_stock_lot" src="https://github.com/user-attachments/assets/d87125bc-521c-42c4-8168-fc88580741dc" />
<img width="2560" height="1323" alt="shipmed_account" src="https://github.com/user-attachments/assets/fe3ab896-20d3-48d0-bd31-8da4c9af0b4e" />
<img width="2048" height="1167" alt="shipmed_usage_2 5x" src="https://github.com/user-attachments/assets/8be1449e-97e1-41bc-9837-e0f452128ec1" />

<br/>

## 🚀 로컬 실행
JDK 17, Docker, Node.js가 필요하다. 루트에 `.env`(`POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`)를 만든 뒤:

```bash
./gradlew bootRun                          # PostgreSQL·mailpit 컨테이너, 마이그레이션, 로컬 seed까지
cd frontend && npm install && npm run dev  # 화면
```

- 화면: http://localhost:5173 (관리자 `local-admin`, 비밀번호는 `application-local.yaml`)
- 알림 메일함(mailpit): http://localhost:8025

<br/>

## 🧪 테스트
### 백엔드
```bash
./gradlew test
```
- Testcontainers가 PostgreSQL 컨테이너를 띄우므로 Docker가 켜져 있어야 한다. 로컬 DB와 seed는 쓰지 않는다.
- "오늘"은 고정 Clock(2026-07-22 UTC)으로 판정한다.
- 테스트 197개. 서비스 단위 테스트와 실제 PostgreSQL을 쓰는 통합 테스트로 나뉜다. 인수 조건은 [requirements 5장](docs/requirements.md)의 시나리오다(권한, 입고·사용·취소, 동시성, 멱등성, 재고 현황 등).
- CI(GitHub Actions)는 PR마다 `./gradlew build`를 돌린다.

### E2E (Playwright)
```bash
cd frontend
npx playwright install chromium
E2E_PASSWORD=<officer_1 비밀번호> npm run e2e
```
- 실행:
  1. 서버를 `local` 프로파일로 먼저 킨다.
  2. 5173 개발 서버는 꺼져 있으면 Playwright가 띄운다.
- 시나리오:
  1. 로그인 → 재고 현황.
  2. 입고 → 사용 → 이력에서 취소(가용 수량이 입고 → 차감 → 복원 순으로 바뀌는지).
- `officer_1` 비밀번호가 필요하다. 저장소에는 해시만 있으므로, 비밀번호를 모르면 `R__seed_users.sql`의 해시를 직접 만든 비밀번호의 BCrypt 해시로 바꾸고 DB를 다시 만든다.

<br/>

## 📚 문서
| 문서                                    | 내용                                                                        |
|-----------------------------------------|-----------------------------------------------------------------------------|
| [requirements.md](docs/requirements.md) | 무엇을: MVP 범위, 역할별 권한, 재고 판정 규칙, 엣지 케이스, 테스트 시나리오 |
| [design.md](docs/design.md)             | 어떻게: 데이터 모델, 인증·권한 판정 순서, API, 핵심 로직, 동시성            |
| [decisions.md](docs/decisions.md)       | 왜: 설계 결정과 근거, 미해결·유보 항목                                      |

<br/>

## 🏷️ 버전 이력
| 버전   | 내용                                        |
|--------|---------------------------------------------|
| v0.1.7 | MVP: 입고·사용·취소·재고 현황 API, NCP 배포 |
| v0.2.0 | Thymeleaf 화면                              |
| v0.3.0 | 로트 폐기와 사용 이력                       |
| v0.4.0 | 재고 현황 폐기 대상 표시                    |
| v0.4.1 | 계정 이메일과 만료·임박 알림 메일           |
| v0.4.2 | 계정 이메일 필수화                          |
| v0.5.0 | 목록 커서 전환                              |
| v0.6.0 | React 화면 기반                             |
| v0.6.1 | React 나머지 화면과 무한 스크롤             |
| v0.6.2 | Thymeleaf 삭제와 React 화면 디자인          |
| v0.6.3 | 사용과 사용 이력 화면 합치기                |
| v0.7.0 | 선박·약품 중복 등록 막기                    |
| v0.7.1 | 로컬 실무형 seed 데이터                     |
| v1.0.0 | 문서화 및 릴리스                            |

<br/>

## ☁️ 배포 상태
<img width="1568" height="923" alt="shipmed_pipe" src="https://github.com/user-attachments/assets/757c562e-b508-435c-a33f-9143bcae7ccc" />
<img width="1386" height="753" alt="shipmed_infra" src="https://github.com/user-attachments/assets/ab6a6b06-a2f4-4e63-b4e7-335872da3e0c" />