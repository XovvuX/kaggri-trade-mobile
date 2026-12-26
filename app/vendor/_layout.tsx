import React from "react";
import { Redirect, Stack } from "expo-router";
import { colors } from "@/theme";
import { useAuthStore } from "@/stores/auth-store";

export default function VendorRoutesLayout() {
  const hydrated = useAuthStore((s) => s.hydrated);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const user = useAuthStore((s) => s.user);

  if (!hydrated) return null;
  if (!isAuthenticated || user?.role !== "vendor") {
    return <Redirect href="/auth/login?role=vendor" />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.bg },
        animation: "slide_from_right",
      }}
    />
  );
}
