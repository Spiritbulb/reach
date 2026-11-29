import { Redirect } from 'expo-router';

// The seller home used to live here. Old links and pushes from older builds still open it.
export default function Dashboard() {
  return <Redirect href="/deliver/orders" />;
}
