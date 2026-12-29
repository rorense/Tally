import { Redirect, useLocalSearchParams } from 'expo-router';

/** Target of the `tally://join/EURO-4K7P` deep link that the Share screen sends. */
export default function JoinDeepLink() {
  const { code } = useLocalSearchParams<{ code: string }>();
  return <Redirect href={`/trip/join?code=${encodeURIComponent(code ?? '')}`} />;
}
