import { describe, expect, it } from 'vitest';
import {
  STUDY_VIDEO_APP_KEY,
  matchesStudyKeyword,
  normalizeStudyKeyword,
  studyKeywordProblem,
  studyVideoKey,
} from '../src';

const KEYWORDS = ['신용평가', 'ADsP', 'aml', 'power bi', '금리 리스크'];

describe('study keywords', () => {
  it('normalizes like the server', () => {
    expect(normalizeStudyKeyword('  Power   BI ')).toBe('power bi');
  });

  it('rejects short, long and broad keywords', () => {
    expect(studyKeywordProblem('pd')).toBe('too_short');
    expect(studyKeywordProblem('a i')).toBe('too_short');
    expect(studyKeywordProblem('돈')).toBe('too_short');
    expect(studyKeywordProblem('금융')).toBe('too_broad');
    expect(studyKeywordProblem('데 이 터')).toBe('too_broad');
    expect(studyKeywordProblem('youtube')).toBe('too_broad');
    expect(studyKeywordProblem('x'.repeat(31))).toBe('too_long');
    expect(studyKeywordProblem('금리 리스크')).toBeNull();
    expect(studyKeywordProblem('etl')).toBeNull();
    expect(studyKeywordProblem('여신')).toBeNull();
  });

  it('matches Korean anywhere, ignoring spaces', () => {
    expect(matchesStudyKeyword('신용 평가 모형 기초 - YouTube - Chrome', KEYWORDS)).toBe(true);
    expect(matchesStudyKeyword('(3) 은행 금리리스크 관리 - YouTube', KEYWORDS)).toBe(true);
    expect(matchesStudyKeyword('먹방 브이로그 - YouTube', KEYWORDS)).toBe(false);
  });

  it('matches ASCII keywords as whole words only', () => {
    expect(matchesStudyKeyword('ADsP 1과목 요약 - YouTube', KEYWORDS)).toBe(true);
    expect(matchesStudyKeyword('PowerBI 대시보드 - YouTube', KEYWORDS)).toBe(true);
    expect(matchesStudyKeyword('AML 자금세탁방지 - YouTube', KEYWORDS)).toBe(true);
    expect(matchesStudyKeyword('HTML 기초 - YouTube', KEYWORDS)).toBe(false);
    expect(matchesStudyKeyword('Gaming setup - YouTube', KEYWORDS)).toBe(false);
  });

  it('ignores the YouTube and browser suffix', () => {
    expect(matchesStudyKeyword('먹방 - YouTube - power bi browser', KEYWORDS)).toBe(false);
  });

  it('skips banned keywords even if stored', () => {
    expect(matchesStudyKeyword('금융 뉴스 - YouTube', ['금융'])).toBe(false);
  });

  it('turns only matching YouTube windows into the study key', () => {
    expect(studyVideoKey('web:youtube', 'ADsP 기출 - YouTube', KEYWORDS)).toBe(STUDY_VIDEO_APP_KEY);
    expect(studyVideoKey('web:youtube', '먹방 - YouTube', KEYWORDS)).toBe('web:youtube');
    expect(studyVideoKey('web:netflix', 'ADsP - Netflix', KEYWORDS)).toBe('web:netflix');
    expect(studyVideoKey('web:youtube', 'ADsP 기출 - YouTube', [])).toBe('web:youtube');
  });
});
