import { useState, FC } from 'react';
import {
  TextInput,
  StyleSheet,
  StyleProp,
  TextStyle,
  TextInputProps,
} from 'react-native';

export interface InputChangeEvent {
  value: string;
}

export type InputType = 'text' | 'number' | 'digit' | 'idcard';

export type InputConfirmType =
  'send' | 'search' | 'next' | 'go' | 'done' | 'return';

export interface InputProps {
  name?: string;
  style?: StyleProp<TextStyle>;
  /** Controlled input value. */
  value?: string;
  /** Initial value for uncontrolled usage. */
  defaultValue?: string;
  /** Keyboard type, mirroring the Taro input types. */
  type?: InputType;
  /** Whether the input holds a password. */
  password?: boolean;
  placeholder?: string;
  placeholderTextColor?: string;
  disabled?: boolean;
  /** Maximum number of characters; -1 means unlimited. Defaults to 140 like Taro. */
  maxlength?: number;
  /** Focus the input automatically on mount. */
  focus?: boolean;
  /** Text displayed on the return key. */
  confirmType?: InputConfirmType;
  onChange?: (event: InputChangeEvent) => void;
  onFocus?: (event: InputChangeEvent) => void;
  onBlur?: (event: InputChangeEvent) => void;
  onConfirm?: (event: InputChangeEvent) => void;
}

const KEYBOARD_TYPES: Record<InputType, TextInputProps['keyboardType']> = {
  text: 'default',
  number: 'number-pad',
  digit: 'decimal-pad',
  idcard: 'default',
};

const RETURN_KEY_TYPES: Record<
  InputConfirmType,
  TextInputProps['returnKeyType']
> = {
  send: 'send',
  search: 'search',
  next: 'next',
  go: 'go',
  done: 'done',
  return: 'default',
};

export const Input: FC<InputProps> = props => {
  const {
    style,
    value,
    defaultValue = '',
    type = 'text',
    password,
    placeholder,
    placeholderTextColor = '#b2b2b2',
    disabled,
    maxlength = 140,
    focus,
    confirmType = 'done',
    onChange,
    onFocus,
    onBlur,
    onConfirm,
  } = props;

  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState(defaultValue);
  const currentValue = isControlled ? value : internalValue;

  const truncate = (next: string) =>
    maxlength >= 0 && next.length > maxlength ? next.slice(0, maxlength) : next;

  const handleChangeText = (next: string) => {
    const nextValue = truncate(next);
    if (!isControlled) {
      setInternalValue(nextValue);
    }
    if (onChange) {
      onChange({ value: nextValue });
    }
  };

  const handleFocus = () => {
    if (onFocus) {
      onFocus({ value: currentValue });
    }
  };

  const handleBlur = () => {
    if (onBlur) {
      onBlur({ value: currentValue });
    }
  };

  const handleSubmitEditing = (event: { nativeEvent: { text?: string } }) => {
    if (onConfirm) {
      onConfirm({ value: event.nativeEvent.text ?? currentValue });
    }
  };

  return (
    <TextInput
      value={currentValue}
      keyboardType={KEYBOARD_TYPES[type]}
      secureTextEntry={!!password}
      placeholder={placeholder}
      placeholderTextColor={placeholderTextColor}
      editable={!disabled}
      maxLength={maxlength >= 0 ? maxlength : undefined}
      autoFocus={!!focus}
      returnKeyType={RETURN_KEY_TYPES[confirmType]}
      onChangeText={handleChangeText}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onSubmitEditing={handleSubmitEditing}
      style={[styles.input, style]}
    />
  );
};

const styles = StyleSheet.create({
  input: {
    height: 40,
    fontSize: 15,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
});
