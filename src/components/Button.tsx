import React from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextStyle,
  ViewStyle,
} from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { borderRadius, colors, fontWeight } from "@/theme";

type IconName = React.ComponentProps<typeof MaterialIcons>["name"];

type Props = {
  title: string;
  onPress?: () => void;
  variant?: "primary" | "secondary" | "outline" | "danger" | "ghost";
  size?: "sm" | "md" | "lg";
  icon?: IconName;
  iconRight?: IconName;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  accessibilityLabel?: string;
  style?: ViewStyle;
  textStyle?: TextStyle;
};

export function Button({
  title,
  onPress,
  variant = "primary",
  size = "md",
  icon,
  iconRight,
  disabled,
  loading,
  fullWidth,
  accessibilityLabel,
  style,
  textStyle,
}: Props) {
  const bgMap: Record<string, string> = {
    primary: colors.green,
    secondary: colors.panel,
    outline: colors.panel,
    danger: colors.badgeRedBg,
    ghost: "transparent",
  };
  const textColorMap: Record<string, string> = {
    primary: colors.white,
    secondary: colors.text,
    outline: colors.text,
    danger: colors.badgeRedText,
    ghost: colors.green,
  };
  const borderMap: Record<string, string | undefined> = {
    primary: colors.green,
    secondary: colors.inputBorder,
    outline: colors.inputBorder,
    danger: colors.errorContainer,
    ghost: undefined,
  };

  const heights = { sm: 38, md: 44, lg: 48 };
  const paddings = { sm: 12, md: 16, lg: 20 };
  const fontSizes = { sm: 12, md: 14, lg: 15 };
  const iconSizes = { sm: 16, md: 18, lg: 18 };

  const borderColor = borderMap[variant];
  const isDisabled = Boolean(disabled || loading);

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: isDisabled, busy: Boolean(loading) }}
      android_ripple={{ color: "rgba(0,0,0,0.08)" }}
      hitSlop={size === "sm" ? { top: 4, bottom: 4 } : undefined}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: bgMap[variant],
          minHeight: heights[size],
          paddingHorizontal: paddings[size],
          opacity: isDisabled ? 0.5 : pressed ? 0.88 : 1,
          borderWidth: borderColor ? 1 : 0,
          borderColor,
        },
        fullWidth && { width: "100%" },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={textColorMap[variant]} />
      ) : (
        <>
          {icon && (
            <MaterialIcons
              name={icon}
              size={iconSizes[size]}
              color={textColorMap[variant]}
            />
          )}
          <Text
            style={[
              styles.label,
              { color: textColorMap[variant], fontSize: fontSizes[size] },
              textStyle,
            ]}
          >
            {title}
          </Text>
          {iconRight && (
            <MaterialIcons
              name={iconRight}
              size={iconSizes[size]}
              color={textColorMap[variant]}
            />
          )}
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: borderRadius.md,
    gap: 8,
  },
  label: {
    fontWeight: fontWeight.bold,
  },
});
