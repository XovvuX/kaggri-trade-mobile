import React, { useEffect } from "react";
import { View, ActivityIndicator } from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { colors } from "@/theme";
import { useAuthStore } from "@/stores/auth-store";

export default function RootLayout() {
  const hydrated = useAuthStore((s) => s.hydrated);
  const hydrate = useAuthStore((s) => s.hydrate);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  if (!hydrated) {
    return (
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <View
          style={{
            flex: 1,
            backgroundColor: colors.bg,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <ActivityIndicator size="large" color={colors.green} />
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bg },
          animation: "slide_from_right",
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="auth/login" />
        <Stack.Screen name="auth/register" />
        <Stack.Screen name="(buyer)" />
        <Stack.Screen name="(vendor)" />
        <Stack.Screen name="buyer/product/[id]" />
        <Stack.Screen name="buyer/cart" />
        <Stack.Screen name="buyer/checkout" />
        <Stack.Screen name="buyer/payment" />
        <Stack.Screen name="buyer/order-success" options={{ gestureEnabled: false }} />
        <Stack.Screen name="buyer/order/[id]" />
        <Stack.Screen name="buyer/profile-edit" />
        <Stack.Screen name="buyer/debts" />
        <Stack.Screen name="buyer/debt-payment" />
        <Stack.Screen name="buyer/credit-application" />
        <Stack.Screen name="buyer/dispute" />
        <Stack.Screen name="buyer/subscriptions" />
        <Stack.Screen name="vendor" />
      </Stack>
    </SafeAreaProvider>
  );
}
