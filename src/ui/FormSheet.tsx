import { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { space, Text, useColors } from './index';

/**
 * A bottom sheet for short forms. On iOS this is the system page sheet (swipe down to dismiss).
 * `closeLabel` names the header button: "Cancel" (default) when closing discards input, "Done" when
 * changes already applied as they were made.
 */
export function FormSheet({
  visible,
  title,
  onClose,
  closeLabel = 'Cancel',
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  closeLabel?: 'Cancel' | 'Done';
  children: ReactNode;
}) {
  const color = useColors();
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: color.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: space.lg, borderBottomWidth: 0.5, borderBottomColor: color.separator }}>
          <Text variant="headline">{title}</Text>
          <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close">
            <Text variant="body" tone="tint" style={closeLabel === 'Done' ? { fontWeight: '600' } : undefined}>{closeLabel}</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxl }} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}
