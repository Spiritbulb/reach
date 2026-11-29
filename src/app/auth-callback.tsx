import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';

// signInWithSpiritbulb reads the reach://auth-callback URL itself. This screen only exists so the
// router has somewhere to land when the OS also hands it that link:
// - on Android the intent reaches Expo Router too, which pushes this screen over Landing while
//   Landing is still redeeming: go back to it (replace would stack a second Landing);
// - a cold start on the link (Android killed the app mid-login) has nothing to go back to and the
//   PKCE verifier is gone, so land on Landing instead of showing an error.
export default function AuthCallback() {
  const router = useRouter();

  useEffect(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [router]);

  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator size="large" />
    </View>
  );
}
