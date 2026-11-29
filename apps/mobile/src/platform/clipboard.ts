import * as Clipboard from 'expo-clipboard';

/** Copies text to the system clipboard. Resolves false when the platform refuses. */
export async function copyText(text: string): Promise<boolean> {
  try {
    return await Clipboard.setStringAsync(text);
  } catch {
    return false;
  }
}
