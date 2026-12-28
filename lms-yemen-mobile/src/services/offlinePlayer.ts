import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import { printedPageUrlForLesson, htmlLessonUrl, sampleHtmlUrl, pageRangeForLesson } from './contentUrls';

const OFFLINE_KEY = 'lms_mobile_offline_lessons_v1';

export interface OfflineLesson {
  lessonId: string;
  htmlFile?: string;
  pages: string[];
  savedAt: string;
}

async function readManifest(): Promise<Record<string, OfflineLesson>> {
  try {
    const raw = await AsyncStorage.getItem(OFFLINE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

async function writeManifest(manifest: Record<string, OfflineLesson>) {
  await AsyncStorage.setItem(OFFLINE_KEY, JSON.stringify(manifest));
}

export async function getOfflineLesson(lessonId: string): Promise<OfflineLesson | null> {
  const manifest = await readManifest();
  return manifest[lessonId] || null;
}

export async function downloadLessonOffline(lessonId: string, onProgress?: (pct: number) => void): Promise<OfflineLesson> {
  const dir = FileSystem.documentDirectory + 'offline/' + lessonId + '/';
  await FileSystem.makeDirectoryAsync(dir, { intermediates: true }).catch(() => {});

  const range = pageRangeForLesson(lessonId);
  const total = range ? range.end - range.start + 1 : 7;
  let count = 0;
  const pages: string[] = [];
  let htmlFile: string | undefined;

  const htmlUrl = htmlLessonUrl(lessonId) || sampleHtmlUrl();
  const htmlDest = dir + 'lesson.html';
  try {
    const res = await FileSystem.downloadAsync(htmlUrl, htmlDest);
    if (res && res.status === 200) htmlFile = htmlDest;
  } catch {}

  const pageStart = range ? range.start : 36;
  const pageEnd = range ? range.end : 42;
  for (let p = pageStart; p <= pageEnd; p++) {
    const dest = dir + 'page-' + p + '.webp';
    try {
      const res = await FileSystem.downloadAsync(printedPageUrlForLesson(lessonId, p), dest);
      if (res && res.status === 200) pages.push(dest);
    } catch {}
    count++;
    onProgress?.(Math.min(99, Math.round((count / total) * 100)));
  }

  const record: OfflineLesson = { lessonId, htmlFile, pages, savedAt: new Date().toISOString() };
  const manifest = await readManifest();
  manifest[lessonId] = record;
  await writeManifest(manifest);
  onProgress?.(100);
  return record;
}

export async function clearOfflineLesson(lessonId: string): Promise<void> {
  const dir = FileSystem.documentDirectory + 'offline/' + lessonId + '/';
  await FileSystem.deleteAsync(dir, { idempotent: true }).catch(() => {});
  const manifest = await readManifest();
  delete manifest[lessonId];
  await writeManifest(manifest);
}

export function offlineHtmlSource(record: OfflineLesson | null, remoteUrl: string): { uri: string } {
  if (record && record.htmlFile) return { uri: 'file://' + record.htmlFile };
  return { uri: remoteUrl };
}

export function offlinePageSource(record: OfflineLesson | null, lessonId: string, page: number): { uri: string } {
  const local = record?.pages.find((p) => p.endsWith('page-' + page + '.webp'));
  if (local) return { uri: 'file://' + local };
  return { uri: printedPageUrlForLesson(lessonId, page) };
}
