// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

import type { ReactNode } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { sheet } from "./signUpSheet";

// A sheet that slides up from the bottom, like "Create a team". Tapping outside
// closes it; screen readers use the sheet's close button instead.
export function SheetFrame({
  testID,
  onClose,
  children,
}: {
  testID: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={sheet.backdrop}
      >
        <Pressable accessible={false} onPress={onClose} style={StyleSheet.absoluteFill} />
        <SafeAreaView
          testID={testID}
          edges={["bottom"]}
          style={sheet.card}
          accessibilityViewIsModal
        >
          {children}
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  );
}
