import React from "react";
import { Pressable, StyleSheet, Text, ViewStyle } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { borderRadius, colors, fontSize, fontWeight } from "@/theme";

type IconName = React.ComponentProps<typeof MaterialIcons>["name"];

type Props = {
  label: string;
  emoji?: string;
  icon?: IconName;
  active?: boolean;
  onPress?: () => void;
  style?: ViewStyle;
};

export function CategoryChip({
  label,
  emoji,
  icon,
  active,
  onPress,
  style,
}: Props) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: Boolean(active) }}
      hitSlop={{ top: 4, bottom: 4 }}
      style={({ pressed }) => [
        styles.chip,
        active && styles.chipActive,
        pressed && { opacity: 0.85 },
        style,
      ]}
    >
      {icon && (
        <MaterialIcons
          name={icon}
          size={16}
          color={active ? colors.white : colors.text}
        />
      )}
      {emoji && !icon && <Text style={styles.emoji}>{emoji}</Text>}
      <Text style={[styles.label, active && styles.labelActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 36,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: borderRadius.sm,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    gap: 6,
  },
  chipActive: {
    backgroundColor: colors.green,
    borderColor: colors.green,
  },
  emoji: {
    fontSize: 14,
  },
  label: {
    fontSize: fontSize["label-md"],
    fontWeight: fontWeight.bold,
    color: colors.textSecondary,
  },
  labelActive: {
    color: colors.white,
  },
});
