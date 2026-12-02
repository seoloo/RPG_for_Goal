/**
 * Last known study keywords in force today (from get_blocking_state). A YouTube
 * window whose title holds one is reported as STUDY_VIDEO_APP_KEY, which is
 * neither blocked nor charged. The list is empty once today's study-video cap
 * is used up, so such videos go back to plain YouTube. Titles stay on this PC.
 */

import { appKeyFromDesktop, studyVideoKey } from '@rpg/core';

const STORE_KEY = 'rpg.study-keywords';

let keywords: readonly string[] = load();

function load(): readonly string[] {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) && parsed.every((k) => typeof k === 'string') ? parsed : [];
  } catch {
    return [];
  }
}

export function setStudyKeywords(next: readonly string[]): void {
  keywords = [...next];
  localStorage.setItem(STORE_KEY, JSON.stringify(keywords));
}

/** The app key for a foreground window, study videos included. */
export function desktopAppKey(exe: string, title: string): string {
  return studyVideoKey(appKeyFromDesktop(exe, title), title, keywords);
}
