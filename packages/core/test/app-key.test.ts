import { describe, expect, it } from 'vitest';
import { RESET_APP_KEY, appKeyFromAndroidPackage, appKeyFromDesktop, appKeyFromIosLabel } from '../src';

describe('app keys', () => {
  it('recognises sites inside browsers without keeping the title', () => {
    expect(appKeyFromDesktop('chrome.exe', 'Lo-fi beats - YouTube - Chrome')).toBe('web:youtube');
    expect(appKeyFromDesktop('Whale.exe', '나무위키: 우리 모두의 위키')).toBe('web:namuwiki');
    expect(appKeyFromDesktop('msedge.exe', 'My notes')).toBe('web:other');
  });

  it('recognises OTT and community sites', () => {
    expect(appKeyFromDesktop('chrome.exe', '환승연애 | TVING - Chrome')).toBe('web:tving');
    expect(appKeyFromDesktop('chrome.exe', '쿠팡플레이 - Chrome')).toBe('web:coupangplay');
    expect(appKeyFromDesktop('msedge.exe', 'Disney+ | 디즈니+')).toBe('web:disneyplus');
    expect(appKeyFromDesktop('whale.exe', '야구 갤러리 - 커뮤니티 포털 디시인사이드')).toBe('web:dcinside');
    expect(appKeyFromDesktop('chrome.exe', '포텐 터짐 - 에펨코리아')).toBe('web:fmkorea');
    expect(appKeyFromDesktop('chrome.exe', 'Threads - Google Chrome')).toBe('web:threads');
    expect(appKeyFromDesktop('chrome.exe', '홍길동 (@gildong) on Threads')).toBe('web:threads');
  });

  it('does not take study pages about threads for the SNS', () => {
    expect(appKeyFromDesktop('chrome.exe', 'Threads in Java - Tutorial - Chrome')).toBe('web:other');
    expect(appKeyFromDesktop('chrome.exe', '운영체제 스레드와 프로세스 - Chrome')).toBe('web:other');
  });

  it('maps reset sites to one neutral key, in any browser', () => {
    expect(RESET_APP_KEY).toBe('web:reset');
    expect(appKeyFromDesktop('chrome.exe', 'Free Videos - Pornhub.com - Chrome')).toBe(RESET_APP_KEY);
    expect(appKeyFromDesktop('msedge.exe', 'XVIDEOS.COM')).toBe(RESET_APP_KEY);
    expect(appKeyFromDesktop('chrome.exe', 'Free Porn Videos & Sex Movies | Pornhub - Google Chrome')).toBe(
      RESET_APP_KEY,
    );
    expect(appKeyFromDesktop('msedge.exe', 'Hot clip - xHamster - 개인 - Microsoft Edge')).toBe(RESET_APP_KEY);
    expect(appKeyFromDesktop('firefox.exe', 'hanime.tv — Mozilla Firefox')).toBe(RESET_APP_KEY);
    expect(appKeyFromDesktop('whale.exe', '야동 - Whale')).toBe(RESET_APP_KEY);
    // only browsers: a native app with the same word is keyed by its exe
    expect(appKeyFromDesktop('notepad.exe', 'pornhub.txt')).toBe('win:notepad.exe');
  });

  it('does not reset on pages that only mention a reset site', () => {
    // search results: the query is the site name, but the page is the search engine
    expect(appKeyFromDesktop('chrome.exe', 'pornhub - Google 검색 - Chrome')).toBe('web:other');
    expect(appKeyFromDesktop('whale.exe', 'xvideos.com : 네이버 검색 - Whale')).toBe('web:other');
    expect(appKeyFromDesktop('msedge.exe', 'xnxx - 검색 - 개인 - Microsoft Edge')).toBe('web:other');
    expect(appKeyFromDesktop('chrome.exe', '야동 – Daum 검색 - Chrome')).toBe('web:other');
    // articles, videos and posts that name a site inside their own title
    expect(appKeyFromDesktop('chrome.exe', 'Pornhub 개인정보 유출 사건 정리 - 연합뉴스 - Chrome')).toBe('web:other');
    expect(appKeyFromDesktop('whale.exe', '야동 끊는 법 : 네이버 블로그 - Whale')).toBe('web:other');
    expect(appKeyFromDesktop('chrome.exe', 'Why xvideos got fined - YouTube - Chrome')).toBe('web:youtube');
    expect(appKeyFromDesktop('chrome.exe', '야동 모음 - Whale')).toBe('web:other');
  });

  it('keys native apps by executable', () => {
    expect(appKeyFromDesktop('Steam.exe', 'Steam')).toBe('win:steam.exe');
  });

  it('normalizes mobile identifiers', () => {
    expect(appKeyFromAndroidPackage('com.Instagram.android')).toBe('android:com.instagram.android');
    expect(appKeyFromIosLabel('You Tube')).toBe('ios:you-tube');
  });
});
