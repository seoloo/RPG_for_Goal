/**
 * Suggested study keywords for finance-sector data analysis / engineering.
 * Specific on purpose: broad words (금융, 주식, 데이터) are refused by the rules.
 */
export const KEYWORD_SUGGESTIONS: ReadonlyArray<{ group: string; words: readonly string[] }> = [
  { group: '자격증', words: ['ADsP', 'ADP', 'SQLD', 'SQLP', '빅데이터분석기사', '신용분석사', '투자자산운용사', 'FRM'] },
  {
    group: '금융 도메인',
    words: [
      '신용평가', '신용리스크', '부도율', '바젤', 'BIS비율', '여신', '예대마진', '리스크 관리',
      '이상거래탐지', 'FDS', '자금세탁방지', 'AML', 'KYC', '마이데이터', '오픈뱅킹', '신용정보법',
    ],
  },
  { group: '데이터 분석', words: ['SQL', 'pandas', '회귀분석', 'A/B 테스트', '코호트', '고객 이탈', 'Tableau', 'Power BI'] },
  {
    group: '데이터 엔지니어링',
    words: ['데이터 엔지니어', '데이터 파이프라인', 'ETL', 'Airflow', 'Spark', 'Kafka', '데이터 웨어하우스', 'dbt'],
  },
];
