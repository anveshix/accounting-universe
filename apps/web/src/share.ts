/**
 * "Send to my teacher". On a phone the system share sheet opens with the progress file attached, so the student can pick
 * WhatsApp, email or Bluetooth in one tap. Where the browser cannot share files (most laptops), the file is downloaded
 * instead and the student is told to send it. Nothing is uploaded by the app itself: the student chooses where it goes.
 */
import { download } from './pages/progress';

export type ShareResult = 'shared' | 'saved' | 'cancelled';

interface FileShareNavigator {
  canShare?: (data: { files: File[] }) => boolean;
  share?: (data: { files: File[]; title?: string; text?: string }) => Promise<void>;
}

export function canShareFile(file: File, nav: FileShareNavigator = navigator as FileShareNavigator): boolean {
  try {
    return typeof nav.share === 'function' && typeof nav.canShare === 'function' && nav.canShare({ files: [file] });
  } catch {
    return false;
  }
}

export async function shareOrSave(name: string, text: string, type: string, message: { title: string; text: string }, nav: FileShareNavigator = navigator as FileShareNavigator): Promise<ShareResult> {
  const file = new File([text], name, { type });
  if (canShareFile(file, nav)) {
    try {
      await nav.share!({ files: [file], title: message.title, text: message.text });
      return 'shared';
    } catch (e) {
      if ((e as { name?: string })?.name === 'AbortError') return 'cancelled';
      /* the share sheet failed: fall back to a download so the student still gets the file */
    }
  }
  download(name, text, type);
  return 'saved';
}

/** accounting-universe-Asha-XII-2026-12-14.json: the teacher can tell the files apart in a folder. */
export function progressFileName(name: string, cls: string, now = new Date()): string {
  const who = (name || 'student').replace(/[^\p{L}\p{M}\p{N}-]+/gu, '_').replace(/^_+|_+$/g, '') || 'student';
  const d = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  return `accounting-universe-${who}-${cls}-${d}.json`;
}
