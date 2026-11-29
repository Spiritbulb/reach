import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';

// signInWithSpiritbulb reads the reach://auth-callback URL itself. This screen only exists so the
// router has somewhere to land if the OS opens the app on that link (e.g. Android killed it
// mid-login): the PKCE verifier is gone, so go back to Landing instead of showing an error.
export default function AuthCallback() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/');
  }, [router]);

  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator size="large" />
    </View>
  );
}
