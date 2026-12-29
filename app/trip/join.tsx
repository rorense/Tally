import { useLocalSearchParams } from 'expo-router';
import { JoinTripForm } from '../../src/components/JoinTripForm';
import { Card, Screen } from '../../src/components/ui';

export default function JoinTripScreen() {
  const { code } = useLocalSearchParams<{ code?: string }>();

  return (
    <Screen>
      <Card>
        <JoinTripForm key={code} initialCode={code} />
      </Card>
    </Screen>
  );
}
