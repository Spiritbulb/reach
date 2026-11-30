import * as Updates from 'expo-updates';
import { isCriticalManifest, updatePrompt, type UpdatePrompt } from '@/lib/update-logic';

/** What to show for a downloaded update waiting for a restart: nothing, the quiet row, or the critical modal. */
export function useUpdatePrompt(): UpdatePrompt {
  const { isUpdatePending, downloadedUpdate } = Updates.useUpdates();
  return updatePrompt({ pending: isUpdatePending, critical: isCriticalManifest(downloadedUpdate?.manifest) });
}
