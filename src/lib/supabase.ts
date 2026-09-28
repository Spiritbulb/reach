import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

if (!url || !key) {
  throw new Error(
    'Missing EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY — copy .env.example to .env'
  );
}

// This is the publishable/anon key — safe to ship in the app bundle by
// design. It has no special privileges beyond what RLS policies on the
// `commerce` project grant to the anon role.
export const supabase = createClient(url, key, {
  auth: { persistSession: false }, // Reach has no accounts yet
});
