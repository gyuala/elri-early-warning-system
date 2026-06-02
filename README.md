# ELRI Sentinel

**중국발 HS6404 신발류 전자상거래 저가·다건 수입 이상징후 조기경보 시스템**

> 관세청 공모전 출품작 | 2026

---

## 프로젝트 개요

전자상거래를 통한 중국산 신발류(HS6404) 수입에서 나타나는 저가 신고·다건 분산 수입 등 이상징후를 월별로 자동 탐지하는 시스템입니다. 5개 이상징후 지표를 조합한 **ELRI(E-commerce Low-price Risk Index)** 지수를 산출해 경보 등급을 부여합니다.

---

## 폴더 구조

```
.
├── data/
│   ├── raw/          # 수집 원본 CSV (git 제외)
│   ├── clean/        # 전처리 완료 CSV
│   └── mart/         # Feature Mart & ELRI 점수
├── pipeline/
│   ├── utils.py                  # 공통 유틸 (경로, 로깅, 저장)
│   ├── clean_comtrade.py         # UN Comtrade 전처리
│   ├── clean_customs.py          # 관세청 API 전처리
│   ├── clean_trass_monthly.py    # TRASS 월별 전처리
│   ├── clean_trass_yearly.py     # TRASS 연도별 전처리
│   ├── clean_trass_country.py    # TRASS 국가별 전처리
│   ├── build_mart.py             # Feature Mart 통합
│   └── elri_score.py             # ELRI 지수 계산
├── main.py                       # 파이프라인 전체 실행
├── trass_crawler_6404.py         # TRASS 크롤러
├── customs_api_6404.py           # 관세청 오픈 API 수집
├── comtrade/
│   └── comtrade_collector.py     # UN Comtrade API 수집
├── .env.example                  # 환경변수 예시
├── .gitignore
└── README.md
```

---

## 데이터 소스

| 소스 | 내용 | 수집 방식 | 기간 |
|------|------|-----------|------|
| TRASS (한국무역통계진흥원) | HS6404 전자상거래 통계 (품목·월별·국가별) | POST 크롤링 | 2021~2026 |
| 관세청 공공데이터포털 | 품목별 국가별 수출입실적 (HS 6단위, 대중국) | Open API | 2021~2026 |
| UN Comtrade | 한국·미국·일본·독일 대중국 수입 (연간) | REST API v1 | 2021~2025 |

---

## 환경 설정

```bash
# 1. 가상환경 생성 및 활성화
python -m venv elri-env
source elri-env/bin/activate  # Windows: elri-env\Scripts\activate

# 2. 패키지 설치
pip install requests pandas python-dotenv beautifulsoup4 lxml

# 3. 환경변수 설정
cp .env.example .env
# .env 파일에 API 키 입력
```

`.env` 파일 형식:

```
DATA_GO_KR_API_KEY=관세청_공공데이터포털_키
COMTRADE_API_KEY=UN_Comtrade_키
```

---

## 실행 방법

### 데이터 수집

```bash
# TRASS (TRASS 사이트에서 직접 크롤링)
python trass_crawler_6404.py

# 관세청 API
python customs_api_6404.py

# UN Comtrade
python comtrade/comtrade_collector.py
```

### 전처리 → Mart → ELRI 일괄 실행

```bash
python main.py
```

특정 단계만 실행하려면 `main.py` 내 `run_pipeline()` 호출 시 스텝 이름을 지정합니다.

```python
run_pipeline(["comtrade_clean", "customs_clean"])  # 일부만 실행
```

---

## ELRI 지수 설계

**산식**

```
ELRI = (0.25 × S₁ + 0.25 × S₂ + 0.20 × S₃ + 0.20 × S₄ + 0.10 × S₅) × 100
```

| 변수 | 설명 | 가중치 |
|------|------|--------|
| S₁ 중국 의존도 | 중국발 전자상거래 금액 비중 | 25% |
| S₂ 건수 급증 | 전자상거래 건수 전년 동월 증감률 | 25% |
| S₃ 저가 압력 | 건당 평균 금액 (낮을수록 위험, 역방향) | 20% |
| S₄ 단가 이탈 | 3개월 이동평균 대비 단가 하락 Z-score | 20% |
| S₅ 글로벌 격차 | Comtrade 연간단가 대비 월단가 괴리율 | 10% |

**경보 구간**

| 등급 | 범위 | 의미 |
|------|------|------|
| 🟢 정상 | ELRI < 30 | 모니터링 유지 |
| 🟡 관찰 | 30 ≤ ELRI < 50 | 주기적 추이 확인 |
| 🟠 주의 | 50 ≤ ELRI < 70 | 이상 패턴 심층 분석 |
| 🔴 우선점검 | 70 ≤ ELRI | 세관 통보 · 즉시 조사 |

---

## 주요 분석 결과

- 2021~2026년 64개월 분석 중 **우선점검 발령 7개월** (2024-04, 2024-05, 2024-10, 2025-04, 2025-09, 2025-11, 2026-04)
- 중국 의존도: **2021년 19% → 2026년 84%** (5년간 4.4배 증가)
- 우선점검 구간의 전형적 패턴: 건수 +35~44% YoY, 금액 +0~5% YoY → **건수-금액 디커플링**
- 계절적 집중: **4월(봄 시즌)** 과 **10~11월(광군제 전후)** 에 집중

---

## 출력 파일

| 파일 | 설명 |
|------|------|
| `data/clean/*_clean.csv` | 전처리 완료 파일 5종 |
| `data/mart/mart_elri_features.csv` | 64행 × 31열 Feature Mart |
| `data/mart/elri_scores.csv` | ELRI 지수 및 경보 등급 (64행 × 21열) |
