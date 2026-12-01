-- 로컬 전용 실무형 데이터: 약품, 의무사관, 비치 기준, 로트, 사용 이력(design 1.4).
-- repeatable은 설명 이름 순서로 실행되므로, 선박·계정 seed 다음에 돌도록 이름을 z로 시작한다.
-- 날짜는 실행 시점(UTC 오늘) 기준. 이미 들어가 있으면(officer_4 존재) 건너뛴다. 바꾸려면 DB를 비우고 다시 만든다.
DO $$
DECLARE
    v_now     timestamptz := now();
    v_today   date := (now() AT TIME ZONE 'UTC')::date;
    v_hash    text;
    surnames  text[] := ARRAY['김','이','박','최','정','강','조','윤','장','임','한','오','서','신','권','황','안','송','류','홍'];
    givens    text[] := ARRAY['민준','서연','도윤','지우','하준','서윤','시우','지민','주원','하은','지호','수아','준서','예린','현우','다은','건우','채원','우진','지아'];
    next_no   int := 4;
    ship      record;
    med       record;
    officers  bigint[];
    ship_no   int;
    want      int;
    have      int;
    target    int;
    pick      int;
    weight_sum int;
    lot_count int;
    use_count int;
    l_id      bigint[];
    l_exp     date[];
    l_recv    timestamptz[];
    l_disc    timestamptz[];
    l_rem     int[];
    l_init    int[];
    l_used    boolean[];
    i         int;
    j         int;
    best      int;
    r         double precision;
    v_exp     date;
    v_recv    timestamptz;
    v_disc    timestamptz;
    v_reason  text;
    v_init    int;
    v_cap     int;
    v_by      bigint;
    v_lot     bigint;
    times     timestamptz[];
    t         timestamptz;
    t_date    date;
    qty       int;
    need      int;
    take      int;
    avail     int;
    cancelled boolean;
    v_usage   bigint;
BEGIN
    IF EXISTS (SELECT 1 FROM tb_user WHERE login_id = 'officer_4') THEN
        RETURN;
    END IF;

    PERFORM setseed(0.2026);

    -- 새 의무사관의 비밀번호는 seed 계정(officer_1)과 같게 한다.
    SELECT password INTO v_hash FROM tb_user WHERE login_id = 'officer_1';

    -- 1. 약품: 이름(용량 포함), 약효 분류, 단위, 기본 최소 수량, 로트 입고 수량, 1회 최대 사용량, 사용 빈도 가중치
    CREATE TEMP TABLE seed_med (
        name text, category text, unit text, min_qty int, lot_qty int, max_use int, weight int, medication_id bigint
    ) ON COMMIT DROP;

    INSERT INTO seed_med (name, category, unit, min_qty, lot_qty, max_use, weight) VALUES
        ('아세트아미노펜 500mg', '해열진통제', '정', 100, 300, 6, 10),
        ('이부프로펜 400mg', '소염진통제', '정', 60, 200, 6, 8),
        ('아스피린 100mg', '항혈소판제', '정', 30, 100, 2, 2),
        ('아목시실린 500mg', '항생제', '캡슐', 42, 100, 6, 4),
        ('아목시실린·클라불란산 625mg', '항생제', '정', 30, 60, 4, 3),
        ('세팔렉신 500mg', '항생제', '캡슐', 40, 100, 8, 3),
        ('독시사이클린 100mg', '항생제', '캡슐', 20, 50, 4, 2),
        ('시프로플록사신 500mg', '항생제', '정', 20, 50, 4, 3),
        ('아지트로마이신 250mg', '항생제', '정', 12, 30, 2, 3),
        ('메트로니다졸 500mg', '항생제', '정', 30, 60, 6, 2),
        ('로페라마이드 2mg', '지사제', '캡슐', 30, 100, 4, 5),
        ('경구수액염', '수분전해질보충제', '포', 20, 50, 3, 4),
        ('오메프라졸 20mg', '위산분비억제제', '캡슐', 28, 100, 2, 4),
        ('수산화알루미늄·마그네슘', '제산제', '정', 50, 200, 4, 5),
        ('메토클로프라미드 10mg', '진토제', '정', 20, 50, 3, 3),
        ('메토클로프라미드 10mg', '진토제', '앰플', 5, 10, 1, 1),
        ('온단세트론 4mg', '진토제', '정', 10, 30, 2, 2),
        ('디멘히드리네이트 50mg', '멀미약', '정', 30, 100, 2, 6),
        ('스코폴라민 패치 1.5mg', '멀미약', '매', 10, 20, 1, 3),
        ('비사코딜 5mg', '변비약', '정', 20, 60, 2, 3),
        ('세티리진 10mg', '항히스타민제', '정', 30, 100, 1, 5),
        ('클로르페니라민 4mg', '항히스타민제', '정', 30, 100, 3, 3),
        ('클로르페니라민 4mg', '항히스타민제', '앰플', 5, 10, 1, 1),
        ('덱스트로메토르판 15mg', '진해제', '정', 30, 100, 3, 5),
        ('아세틸시스테인 200mg', '거담제', '캡슐', 30, 100, 3, 4),
        ('프레드니솔론 5mg', '부신피질호르몬제', '정', 30, 100, 6, 2),
        ('살부타몰 흡입제 100mcg', '기관지확장제', '개', 2, 5, 1, 1),
        ('니트로글리세린 0.6mg', '협심증치료제', '정', 25, 50, 1, 1),
        ('아테놀롤 50mg', '혈압강하제', '정', 28, 60, 1, 1),
        ('푸로세미드 40mg', '이뇨제', '정', 20, 50, 2, 1),
        ('디아제팜 5mg', '항불안제', '정', 20, 50, 2, 1),
        ('할로페리돌 5mg', '항정신병제', '정', 10, 30, 1, 1),
        ('트라마돌 50mg', '진통제', '캡슐', 20, 50, 2, 2),
        ('모르핀 10mg', '마약성진통제', '앰플', 10, 10, 1, 1),
        ('에피네프린 1mg', '아나필락시스치료제', '앰플', 5, 10, 1, 1),
        ('리도카인 2% 5mL', '국소마취제', '앰플', 10, 20, 2, 2),
        ('세프트리악손 1g', '항생제', '바이알', 5, 10, 1, 1),
        ('디클로페낙 75mg', '소염진통제', '앰플', 10, 20, 1, 2),
        ('케토롤락 30mg', '소염진통제', '앰플', 10, 20, 1, 2),
        ('덱사메타손 5mg', '부신피질호르몬제', '앰플', 5, 10, 1, 1),
        ('트라넥삼산 500mg', '지혈제', '앰플', 5, 10, 2, 1),
        ('날록손 0.4mg', '해독제', '앰플', 4, 10, 1, 1),
        ('생리식염수 0.9% 500mL', '수액제', '백', 10, 20, 2, 2),
        ('포도당 5% 500mL', '수액제', '백', 6, 20, 2, 1),
        ('하트만액 500mL', '수액제', '백', 6, 20, 2, 1),
        ('포비돈요오드 10%', '소독제', 'mL', 500, 1000, 30, 6),
        ('클로르헥시딘 0.5%', '소독제', 'mL', 500, 1000, 30, 4),
        ('무피로신 2% 연고', '항생제', 'g', 30, 100, 5, 4),
        ('하이드로코르티손 1% 크림', '부신피질호르몬제', 'g', 30, 100, 5, 3),
        ('클로트리마졸 1% 크림', '항진균제', 'g', 30, 100, 5, 3),
        ('실버설파디아진 1% 크림', '화상치료제', 'g', 100, 500, 20, 2),
        ('아시클로버 5% 크림', '항바이러스제', 'g', 10, 30, 2, 1),
        ('퍼메트린 5% 크림', '외용구충제', 'g', 30, 60, 30, 1),
        ('클로람페니콜 0.5% 점안액', '안과용항생제', 'mL', 10, 50, 5, 3),
        ('테트라카인 0.5% 점안액', '안과용국소마취제', 'mL', 10, 20, 1, 1),
        ('플루오레세인 시험지', '진단용제', '매', 20, 100, 1, 1),
        ('시프로플록사신 0.3% 점이액', '이과용항생제', 'mL', 10, 50, 5, 2),
        ('메벤다졸 100mg', '구충제', '정', 12, 30, 2, 1),
        ('아르테메테르·루메판트린 20/120mg', '말라리아치료제', '정', 24, 48, 4, 1),
        ('활성탄 50g', '해독제', '병', 2, 5, 1, 1),
        ('글루카곤 1mg', '저혈당치료제', '개', 2, 5, 1, 1),
        ('포도당 40% 겔', '저혈당치료제', '개', 5, 10, 1, 1);

    INSERT INTO tb_medication (name, category, unit)
    SELECT s.name, s.category, s.unit
    FROM seed_med AS s
    WHERE NOT EXISTS (
        SELECT 1 FROM tb_medication AS m
        WHERE lower(m.name) = lower(s.name) AND lower(m.unit) = lower(s.unit)
    );

    UPDATE seed_med AS s
    SET medication_id = m.id
    FROM tb_medication AS m
    WHERE lower(m.name) = lower(s.name) AND lower(m.unit) = lower(s.unit);

    -- 2. 의무사관: SHIP-001~097에 1명, 번호가 3의 배수인 선박은 2명. SHIP-098~100은 빈 선박으로 둔다.
    FOR ship IN SELECT id, name FROM tb_ship WHERE name BETWEEN 'SHIP-001' AND 'SHIP-097' ORDER BY name LOOP
        ship_no := substr(ship.name, 6)::int;
        want := CASE WHEN ship_no % 3 = 0 THEN 2 ELSE 1 END;
        SELECT count(*) INTO have FROM tb_user WHERE ship_id = ship.id AND role = 'MEDICAL_OFFICER';
        FOR i IN 1..(want - have) LOOP
            INSERT INTO tb_user (login_id, email, name, password, role, ship_id)
            VALUES ('officer_' || next_no, 'officer' || next_no || '@example.com',
                    surnames[1 + floor(random() * 20)::int] || givens[1 + floor(random() * 20)::int],
                    v_hash, 'MEDICAL_OFFICER', ship.id);
            next_no := next_no + 1;
        END LOOP;
    END LOOP;

    -- 3. 선박마다 비치 기준·로트·사용 이력
    CREATE TEMP TABLE seed_pick (LIKE seed_med) ON COMMIT DROP;

    FOR ship IN SELECT id, name FROM tb_ship WHERE name BETWEEN 'SHIP-001' AND 'SHIP-097' ORDER BY name LOOP
        officers := ARRAY(SELECT id FROM tb_user WHERE ship_id = ship.id AND role = 'MEDICAL_OFFICER' ORDER BY id);
        target := 100 + floor(random() * 201)::int;  -- 선박별 사용 이력 목표 100~300건

        TRUNCATE seed_pick;
        INSERT INTO seed_pick
        SELECT * FROM seed_med ORDER BY random() LIMIT 40 + floor(random() * 21)::int;  -- 약품 40~60종
        SELECT sum(weight) INTO weight_sum FROM seed_pick;

        FOR med IN SELECT * FROM seed_pick ORDER BY medication_id LOOP
            INSERT INTO tb_stock_requirement (min_quantity, ship_id, medication_id)
            VALUES (round(med.min_qty * (0.5 + random())), ship.id, med.medication_id);

            -- 로트 1~4개: 만료 약 12%, 임박(30일 안) 약 15%, 나머지 정상. 만료 로트 절반과 일부 정상 로트는 폐기.
            use_count := round(target::numeric * med.weight / weight_sum)::int;
            lot_count := 1 + floor(random() * 4)::int;
            v_cap := CASE WHEN use_count = 0 THEN med.lot_qty ELSE ceil(use_count * (med.max_use + 1) / 2.0 / lot_count)::int END;
            l_id := '{}'; l_exp := '{}'; l_recv := '{}'; l_disc := '{}'; l_rem := '{}';
            FOR i IN 1..lot_count LOOP
                r := random();
                v_disc := NULL;
                v_reason := NULL;
                IF r < 0.12 THEN
                    v_exp := v_today - (1 + floor(random() * 90)::int);
                    v_recv := v_exp::timestamptz - make_interval(days => 200 + floor(random() * 500)::int);
                    IF random() < 0.5 THEN
                        v_disc := least(v_exp::timestamptz + make_interval(days => 1 + floor(random() * 14)::int), v_now - interval '1 hour');
                        v_reason := '유효기한 경과';
                    END IF;
                ELSE
                    IF r < 0.27 THEN
                        v_exp := v_today + floor(random() * 31)::int;
                    ELSE
                        v_exp := v_today + 31 + floor(random() * 700)::int;
                    END IF;
                    v_recv := v_now - make_interval(days => 7 + floor(random() * 354)::int, hours => floor(random() * 24)::int);
                    IF random() < 0.03 THEN
                        v_disc := v_recv + (v_now - v_recv) * random();
                        v_reason := '보관 중 용기 파손';
                    END IF;
                END IF;
                v_init := greatest(1, round(med.lot_qty * (0.5 + random()))::int);
                v_by := officers[1 + floor(random() * array_length(officers, 1))::int];

                INSERT INTO tb_stock_lot (lot_number, initial_quantity, remaining_quantity, status, discarded_reason,
                                          expiry_date, received_at, discarded_at, created_at,
                                          received_by, discarded_by, ship_id, medication_id)
                VALUES (chr(65 + floor(random() * 26)::int) || to_char(v_recv - interval '60 days', 'YYMMDD') || lpad(i::text, 2, '0'),
                        v_init, v_init, CASE WHEN v_disc IS NULL THEN 'ACTIVE' ELSE 'DISCARDED' END, v_reason,
                        v_exp, v_recv, v_disc, v_recv,
                        v_by, CASE WHEN v_disc IS NULL THEN NULL ELSE v_by END, ship.id, med.medication_id)
                RETURNING id INTO v_lot;

                l_id := l_id || v_lot; l_exp := l_exp || v_exp; l_recv := l_recv || v_recv;
                l_disc := l_disc || v_disc; l_rem := l_rem || v_init;
            END LOOP;

            -- 유효기한이 가장 늦은 폐기 안 된 로트만 수량을 그대로 두고, 나머지는 180일 사용량에 맞춰 줄인다.
            -- FEFO로 먼저 쓰는 로트가 바닥나 다음 로트로 나눠 차감되는 사용이 생기고, 지금 재고는 마지막 로트가 채운다.
            best := 0;
            FOR j IN 1..lot_count LOOP
                IF l_disc[j] IS NULL AND (best = 0 OR l_exp[j] > l_exp[best]) THEN
                    best := j;
                END IF;
            END LOOP;
            FOR j IN 1..lot_count LOOP
                IF j <> best THEN
                    l_rem[j] := greatest(1, round(least(med.lot_qty, greatest(v_cap, med.max_use)) * (0.5 + random()))::int);
                END IF;
            END LOOP;
            l_init := l_rem;

            -- 사용: 최근 180일, 시간순으로 FEFO 차감. 가용이 모자라면 기록하지 않는다(실제로는 409). 약 5%는 취소.
            times := ARRAY(
                SELECT v_now - interval '1 hour' - random() * interval '180 days' AS used_at
                FROM generate_series(1, use_count) ORDER BY used_at);

            FOREACH t IN ARRAY coalesce(times, '{}') LOOP
                t_date := (t AT TIME ZONE 'UTC')::date;
                qty := 1 + floor(random() * med.max_use)::int;

                avail := 0;
                FOR j IN 1..lot_count LOOP
                    IF l_rem[j] > 0 AND l_recv[j] <= t AND (l_disc[j] IS NULL OR l_disc[j] > t) AND l_exp[j] >= t_date THEN
                        avail := avail + l_rem[j];
                    END IF;
                END LOOP;
                CONTINUE WHEN avail < qty;

                cancelled := random() < 0.05;
                v_by := officers[1 + floor(random() * array_length(officers, 1))::int];

                INSERT INTO tb_usage_record (total_quantity, status, used_at, cancelled_at, cancel_reason, idempotency_key,
                                             created_at, cancelled_by, ship_id, medication_id, user_id)
                VALUES (qty, CASE WHEN cancelled THEN 'CANCELLED' ELSE 'ACTIVE' END, t,
                        CASE WHEN cancelled THEN least(t + make_interval(mins => 5 + floor(random() * 600)::int), v_now) END,
                        CASE WHEN cancelled THEN '수량 입력 오류' END,
                        gen_random_uuid()::text, t,
                        CASE WHEN cancelled THEN v_by END, ship.id, med.medication_id, v_by)
                RETURNING id INTO v_usage;

                l_used := array_fill(false, ARRAY[lot_count]);
                need := qty;
                WHILE need > 0 LOOP
                    best := 0;
                    FOR j IN 1..lot_count LOOP
                        IF NOT l_used[j] AND l_rem[j] > 0 AND l_recv[j] <= t AND (l_disc[j] IS NULL OR l_disc[j] > t) AND l_exp[j] >= t_date
                           AND (best = 0 OR (l_exp[j], l_recv[j], l_id[j]) < (l_exp[best], l_recv[best], l_id[best])) THEN
                            best := j;
                        END IF;
                    END LOOP;

                    take := least(need, l_rem[best]);
                    INSERT INTO tb_usage_lot_allocation (allocated_quantity, created_at, usage_id, lot_id)
                    VALUES (take, t, v_usage, l_id[best]);

                    -- 취소된 사용은 차감 후 원래 로트로 복원된 것과 같으므로 잔량을 줄이지 않는다.
                    IF NOT cancelled THEN
                        l_rem[best] := l_rem[best] - take;
                    END IF;
                    l_used[best] := true;
                    need := need - take;
                END LOOP;
            END LOOP;

            FOR j IN 1..lot_count LOOP
                UPDATE tb_stock_lot SET initial_quantity = l_init[j], remaining_quantity = l_rem[j] WHERE id = l_id[j];
            END LOOP;
        END LOOP;
    END LOOP;
END $$;
