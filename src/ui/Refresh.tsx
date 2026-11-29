import { markAllStale } from '@/lib/offline/cache-policy';
import { RefreshControl, type RefreshControlProps } from 'react-native';

/**
 * RefreshControl for pull-to-refresh. Pulling means "show me what's on the server now", so saved
 * responses are marked stale first and the screen's reload goes to the network (or, offline, shows
 * the saved copy again). Props pass straight through, including the ones ScrollView injects.
 */
export function Refresh({ onRefresh, ...props }: RefreshControlProps) {
  return (
    <RefreshControl
      {...props}
      onRefresh={() => {
        markAllStale();
        onRefresh?.();
      }}
    />
  );
}
