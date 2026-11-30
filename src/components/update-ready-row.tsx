import * as Updates from 'expo-updates';
import { useUpdatePrompt } from '@/hooks/use-update-prompt';
import { Row } from '@/ui';

/** A quiet "Update ready" row; renders only while a routine update is downloaded and waiting. */
export function UpdateReadyRow({ last }: { last?: boolean }) {
  if (useUpdatePrompt() !== 'row') return null;
  return (
    <Row
      title="Update ready"
      subtitle="Applies next time you open Reach"
      value="Restart"
      onPress={() => Updates.reloadAsync()}
      chevron
      last={last}
    />
  );
}
