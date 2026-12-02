/**
 * Study videos: a YouTube window whose title holds one of the player's study
 * keywords is not a distraction (docs/GAME_DESIGN.md "공부 영상"). The title is
 * matched on the PC and dropped; only STUDY_VIDEO_APP_KEY leaves the device.
 * The server mirrors the keyword rules (app_private.study_keyword_problem) and
 * enforces the daily cap.
 */

export const STUDY_VIDEO_APP_KEY = 'web:youtube-study';
const YOUTUBE_APP_KEY = 'web:youtube';

export const STUDY_KEYWORD_MAX_LENGTH = 30;
/** Keywords made only of ASCII letters/digits/symbols (ADsP, ETL, ...). Shorter ones (PD, AI) hit too much. */
export const STUDY_KEYWORD_MIN_ASCII = 3;
export const STUDY_KEYWORD_MIN_OTHER = 2;

/**
 * Words that alone would let most of YouTube through (finance news, stock
 * streams, vlogs). Compared without spaces. Phrases that contain them, like
 * "금리 리스크", are fine. Same list as app_private.study_keyword_problem.
 */
export const BANNED_STUDY_KEYWORDS: readonly string[] = [
  '금융', '주식', '투자', '코인', '비트코인', '경제', '부동산', '데이터', '재테크', '뉴스',
  '은행', '증권', '환율', '금리', '돈', '공부', '강의', '강좌', '영상', '리뷰', '꿀팁',
  '브이로그', '쇼츠', '유튜브', 'youtube', 'shorts', 'vlog', 'study', 'news',
];

export type StudyKeywordProblem = 'too_short' | 'too_long' | 'too_broad';

const ASCII_ONLY = /^[\x20-\x7e]+$/;

/** Trimmed, lower case, single spaces: the form stored on the server. */
export function normalizeStudyKeyword(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').toLowerCase();
}

/** Why a (normalized) keyword cannot be used, or null. */
export function studyKeywordProblem(keyword: string): StudyKeywordProblem | null {
  const compact = keyword.replace(/\s/g, '');
  if (keyword.length > STUDY_KEYWORD_MAX_LENGTH) return 'too_long';
  const min = ASCII_ONLY.test(keyword) ? STUDY_KEYWORD_MIN_ASCII : STUDY_KEYWORD_MIN_OTHER;
  if (compact.length < min) return 'too_short';
  if (BANNED_STUDY_KEYWORDS.includes(compact)) return 'too_broad';
  return null;
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The video's own title: browser and "- YouTube" suffixes and the "(3)" unread count removed. */
function videoTitle(windowTitle: string): string {
  return windowTitle.replace(/^\(\d+\)\s*/, '').replace(/\s*[-–—|]\s*youtube\b.*$/i, '');
}

/**
 * ASCII keywords match whole words only (AML is not in HTML), spaces optional
 * between their words. Others (Korean, mixed) match anywhere, spaces ignored,
 * so "신용평가" also finds "신용 평가 모형".
 */
export function matchesStudyKeyword(windowTitle: string, keywords: readonly string[]): boolean {
  const title = videoTitle(windowTitle).toLowerCase();
  const compactTitle = title.replace(/\s/g, '');
  return keywords.some((raw) => {
    const k = normalizeStudyKeyword(raw);
    if (studyKeywordProblem(k)) return false;
    if (ASCII_ONLY.test(k)) {
      const body = k.split(' ').map(escapeRegExp).join('\\s*');
      return new RegExp(`(?<![a-z0-9])${body}(?![a-z0-9])`).test(title);
    }
    return compactTitle.includes(k.replace(/\s/g, ''));
  });
}

/** `web:youtube` becomes STUDY_VIDEO_APP_KEY when the title holds a study keyword. */
export function studyVideoKey(appKey: string, windowTitle: string, keywords: readonly string[]): string {
  return appKey === YOUTUBE_APP_KEY && keywords.length > 0 && matchesStudyKeyword(windowTitle, keywords)
    ? STUDY_VIDEO_APP_KEY
    : appKey;
}
