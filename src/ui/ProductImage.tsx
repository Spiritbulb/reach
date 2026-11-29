import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import { radius, Text, useColors } from './index';

/** A product photo that degrades to the product's initial instead of a broken-image box. */
export function ProductImage({ uri, name, size, style }: { uri?: string | null; name: string; size?: number; style?: StyleProp<ViewStyle> }) {
  const color = useColors();
  const [failed, setFailed] = useState(false);
  const box: ViewStyle = {
    ...(size ? { width: size, height: size } : { width: '100%', aspectRatio: 1 }),
    borderRadius: radius.md,
    backgroundColor: color.surfaceRaised,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  };
  return (
    <View style={[box, style]}>
      {uri && !failed ? (
        <Image source={{ uri }} style={{ width: '100%', height: '100%' }} contentFit="cover" transition={150} onError={() => setFailed(true)} accessibilityLabel={name} />
      ) : (
        <Text variant="title1" tone="tertiary">{name.charAt(0).toUpperCase()}</Text>
      )}
    </View>
  );
}
