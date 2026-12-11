import { post } from './api';
export type EventType =
  'STORY_VIEW' | 'READ_START' | 'READ_TICK' | 'CHAPTER_COMPLETE' | 'COVER_OPEN';
export function trackingAllowed() {
  return typeof window !== 'undefined' && localStorage.getItem('chamtrang-analytics') === 'yes';
}
export function setTrackingConsent(allowed: boolean) {
  localStorage.setItem('chamtrang-analytics', allowed ? 'yes' : 'no');
  if (!allowed) sessionStorage.removeItem('chamtrang-reading-session');
  window.dispatchEvent(new Event('tracking-consent-changed'));
}
export async function track(
  type: EventType,
  storyId: string,
  chapterId?: string,
  activeSeconds = 0,
  progressPercent = 0,
  id?: string,
) {
  if (!trackingAllowed()) return;
  let sessionId = sessionStorage.getItem('chamtrang-reading-session');
  if (!sessionId) {
    sessionId = crypto.randomUUID();
    sessionStorage.setItem('chamtrang-reading-session', sessionId);
  }
  try {
    await post('/tracking/events', {
      id: id || crypto.randomUUID(),
      sessionId,
      storyId,
      chapterId: chapterId || null,
      type,
      activeSeconds,
      progressPercent,
      consent: true,
    });
  } catch {
    /* Tracking never blocks reading. */
  }
}
