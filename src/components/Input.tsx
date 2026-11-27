import React, { useState } from "react";
import {
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { borderRadius, colors, fontSize, fontWeight } from "@/theme";

type IconName = React.ComponentProps<typeof MaterialIcons>["name"];

type Props = TextInputProps & {
  label?: string;
  required?: boolean;
  icon?: IconName;
  rightElement?: React.ReactNode;
  containerStyle?: ViewStyle;
  hint?: string;
  error?: string;
};

export function Input({
  label,
  required,
  icon,
  rightElement,
  containerStyle,
  hint,
  error,
  style,
  onFocus,
  onBlur,
  ...rest
}: Props) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={containerStyle}>
      {label && (
        <Text style={styles.label}>
          {label}
          {required && <Text style={{ color: colors.danger }}> *</Text>}
        </Text>
      )}
      <View style={styles.inputRow}>
        {icon && (
          <MaterialIcons
            name={icon}
            size={18}
            color={error ? colors.danger : focused ? colors.green : colors.muted}
            style={styles.leftIcon}
          />
        )}
        <TextInput
          placeholderTextColor={colors.muted}
          accessibilityLabel={rest.accessibilityLabel ?? label}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[
            styles.input,
            focused && styles.inputFocused,
            Boolean(error) && styles.inputError,
            icon && { paddingLeft: 38 },
            rightElement ? { paddingRight: 44 } : undefined,
            rest.multiline && {
              minHeight: 88,
              textAlignVertical: "top",
              paddingTop: 12,
            },
            style,
          ]}
          {...rest}
        />
        {rightElement && <View style={styles.rightEl}>{rightElement}</View>}
      </View>
      {error ? (
        <View style={styles.errorRow} accessibilityLiveRegion="polite">
          <MaterialIcons name="error-outline" size={14} color={colors.danger} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : (
        hint && <Text style={styles.hint}>{hint}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  label: {
    fontSize: fontSize["label-md"],
    fontWeight: fontWeight.bold,
    color: colors.textSecondary,
    marginBottom: 6,
  },
  inputRow: {
    position: "relative",
    justifyContent: "center",
  },
  leftIcon: {
    position: "absolute",
    left: 12,
    zIndex: 1,
  },
  input: {
    minHeight: 48,
    backgroundColor: colors.panel,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: fontSize["body-md"],
    color: colors.text,
  },
  inputFocused: {
    borderWidth: 1.5,
    borderColor: colors.green,
  },
  inputError: {
    borderWidth: 1.5,
    borderColor: colors.danger,
  },
  rightEl: {
    position: "absolute",
    right: 12,
  },
  hint: {
    fontSize: fontSize["body-sm"],
    color: colors.muted,
    marginTop: 4,
  },
  errorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 4,
  },
  errorText: {
    flex: 1,
    fontSize: fontSize["body-sm"],
    color: colors.danger,
  },
});
