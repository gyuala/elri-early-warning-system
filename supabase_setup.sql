-- ══════════════════════════════════════════════════════
-- ELRI Sentinel — Supabase 테이블 생성 SQL
-- Supabase 대시보드 > SQL Editor에서 실행
-- ══════════════════════════════════════════════════════

-- ① elri_monthly (대시보드 메인 소스, 64행)
CREATE TABLE IF NOT EXISTS elri_monthly (
    year_month              TEXT        PRIMARY KEY,   -- "2024-04"
    year                    INT         NOT NULL,
    month                   INT         NOT NULL,

    -- ELRI 지수 및 경보
    elri                    FLOAT,
    alert_level             TEXT,       -- 정상·관찰·주의·우선점검
    alert_color             TEXT,       -- green·yellow·orange·red

    -- 변수 기여도 (기여도 분해 차트)
    contrib_china_share         FLOAT,
    contrib_count_growth        FLOAT,
    contrib_low_price_pressure  FLOAT,
    contrib_unit_price_drop     FLOAT,
    contrib_global_price_gap    FLOAT,

    -- 전자상거래 원지표 (TRASS)
    ecom_amt                BIGINT,     -- 전자상거래 금액
    ecom_cnt                BIGINT,     -- 전자상거래 건수
    ecom_amt_ratio          FLOAT,      -- 전체 대비 금액 비중(%)
    ecom_cnt_ratio          FLOAT,      -- 전체 대비 건수 비중(%)
    tot_amt                 BIGINT,
    tot_cnt                 BIGINT,

    -- 중국 비중 (국가동향, 연간 브로드캐스트)
    cn_rank                 INT,
    cn_amt_ratio            FLOAT,      -- 중국 금액 비중(%)
    cn_cnt_ratio            FLOAT,      -- 중국 건수 비중(%)

    -- 관세청 수입단가 (customs)
    cus_unit_price_kg       FLOAT,      -- $/kg
    unit_price_ma3          FLOAT,      -- 3개월 이동평균
    unit_price_zscore_3m    FLOAT,      -- 단가 이탈 Z-score
    unit_price_deviation_pct FLOAT,     -- 이탈도(%)

    -- 파생 지표
    cnt_per_amt             FLOAT,      -- 건당 평균금액 (저가 다건 지표)
    ecom_cnt_yoy            FLOAT,      -- 건수 YoY(%)
    ecom_amt_yoy            FLOAT,      -- 금액 YoY(%)
    cus_imp_dlr_yoy         FLOAT,      -- 수입금액 YoY(%)

    created_at              TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_elri_monthly_alert ON elri_monthly(alert_level);
CREATE INDEX IF NOT EXISTS idx_elri_monthly_year  ON elri_monthly(year);


-- ② country_share (국가별 비중, 516행)
CREATE TABLE IF NOT EXISTS country_share (
    id              SERIAL      PRIMARY KEY,
    year            INT         NOT NULL,
    country_code    TEXT        NOT NULL,   -- "CN", "IT", "US"...
    country_name    TEXT,                   -- 한국어 국가명
    rank            INT,                    -- 금액 기준 순위
    amt             BIGINT,                 -- 전자상거래 금액($)
    amt_ratio       FLOAT,                  -- 금액 비중(%)
    cnt             BIGINT,                 -- 건수
    cnt_ratio       FLOAT,                  -- 건수 비중(%)
    tot_amt         BIGINT,                 -- 전체 합계 금액
    tot_cnt         BIGINT,                 -- 전체 합계 건수
    created_at      TIMESTAMPTZ DEFAULT now(),

    UNIQUE (year, country_code)
);

CREATE INDEX IF NOT EXISTS idx_country_share_year         ON country_share(year);
CREATE INDEX IF NOT EXISTS idx_country_share_country_code ON country_share(country_code);


-- ③ intl_price (국제단가 비교, 20행)
CREATE TABLE IF NOT EXISTS intl_price (
    id              SERIAL      PRIMARY KEY,
    year            INT         NOT NULL,
    reporter        TEXT        NOT NULL,   -- "Korea", "USA", "Japan", "Germany"
    reporter_code   INT,
    trade_value     FLOAT,                  -- 수입금액(USD)
    quantity        FLOAT,                  -- 수량(쌍)
    unit_price      FLOAT,                  -- 단가(USD/쌍)
    created_at      TIMESTAMPTZ DEFAULT now(),

    UNIQUE (year, reporter)
);


-- ④ Row Level Security: 대시보드용 읽기 허용
ALTER TABLE elri_monthly  ENABLE ROW LEVEL SECURITY;
ALTER TABLE country_share ENABLE ROW LEVEL SECURITY;
ALTER TABLE intl_price    ENABLE ROW LEVEL SECURITY;

CREATE POLICY "public read elri_monthly"  ON elri_monthly  FOR SELECT USING (true);
CREATE POLICY "public read country_share" ON country_share FOR SELECT USING (true);
CREATE POLICY "public read intl_price"    ON intl_price    FOR SELECT USING (true);
