import { describe, expect, it } from 'vitest';
import { appKeyFromAndroidPackage, appKeyFromDesktop, appKeyFromIosLabel } from '../src';

describe('app keys', () => {
  it('recognises sites inside browsers without keeping the title', () => {
    expect(appKeyFromDesktop('chrome.exe', 'Lo-fi beats - YouTube - Chrome')).toBe('web:youtube');
    expect(appKeyFromDesktop('Whale.exe', '나무위키: 우리 모두의 위키')).toBe('web:namuwiki');
    expect(appKeyFromDesktop('msedge.exe', 'My notes')).toBe('web:other');
  });

  it('keys native apps by executable', () => {
    expect(appKeyFromDesktop('Steam.exe', 'Steam')).toBe('win:steam.exe');
  });

  it('normalizes mobile identifiers', () => {
    expect(appKeyFromAndroidPackage('com.Instagram.android')).toBe('android:com.instagram.android');
    expect(appKeyFromIosLabel('You Tube')).toBe('ios:you-tube');
  });
});
