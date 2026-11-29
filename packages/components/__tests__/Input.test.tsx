import { act, type ReactElement } from 'react';
import { TextInput as RNTextInput } from 'react-native';
import TestRenderer, { type ReactTestRenderer } from 'react-test-renderer';
import { Input } from '../src/Input';

// React 19 schedules the initial render asynchronously, so every
// TestRenderer.create call must be wrapped in act() to flush it.
const create = (element: ReactElement): ReactTestRenderer => {
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = TestRenderer.create(element);
  });
  return renderer;
};

const getNativeProps = (renderer: ReactTestRenderer) =>
  renderer.root.findByType(RNTextInput).props;

describe('Input', () => {
  it('renders with Taro-like defaults', () => {
    const renderer = create(<Input />);
    expect(getNativeProps(renderer).value).toBe('');
    expect(getNativeProps(renderer).keyboardType).toBe('default');
    expect(getNativeProps(renderer).returnKeyType).toBe('done');
    expect(getNativeProps(renderer).secureTextEntry).toBe(false);
    expect(getNativeProps(renderer).editable).toBe(true);
    expect(getNativeProps(renderer).maxLength).toBe(140);
    expect(getNativeProps(renderer).autoFocus).toBe(false);
  });

  it('uses defaultValue for uncontrolled initial state', () => {
    const renderer = create(<Input defaultValue="hello" />);
    expect(getNativeProps(renderer).value).toBe('hello');
  });

  it('reflects the value prop in controlled mode', () => {
    const renderer = create(<Input value="fixed" />);
    expect(getNativeProps(renderer).value).toBe('fixed');
  });

  it('updates internal state and reports changes for uncontrolled usage', () => {
    const onChange = jest.fn();
    const renderer = create(<Input defaultValue="a" onChange={onChange} />);

    act(() => {
      getNativeProps(renderer).onChangeText('ab');
    });

    expect(onChange).toHaveBeenCalledWith({ value: 'ab' });
    expect(getNativeProps(renderer).value).toBe('ab');
  });

  it('reports changes without updating state in controlled mode', () => {
    const onChange = jest.fn();
    const renderer = create(<Input value="fixed" onChange={onChange} />);

    act(() => {
      getNativeProps(renderer).onChangeText('changed');
    });

    expect(onChange).toHaveBeenCalledWith({ value: 'changed' });
    expect(getNativeProps(renderer).value).toBe('fixed');
  });

  it('truncates input beyond maxlength and reports the truncated value', () => {
    const onChange = jest.fn();
    const renderer = create(<Input maxlength={3} onChange={onChange} />);

    act(() => {
      getNativeProps(renderer).onChangeText('abcdef');
    });

    expect(onChange).toHaveBeenCalledWith({ value: 'abc' });
    expect(getNativeProps(renderer).value).toBe('abc');
    expect(getNativeProps(renderer).maxLength).toBe(3);
  });

  it('allows unlimited input when maxlength is -1', () => {
    const renderer = create(<Input maxlength={-1} />);
    act(() => {
      getNativeProps(renderer).onChangeText('1234567890');
    });
    expect(getNativeProps(renderer).value).toBe('1234567890');
    expect(getNativeProps(renderer).maxLength).toBeUndefined();
  });

  it('maps type to the matching keyboard type', () => {
    expect(create(<Input type="number" />).root.findByType(RNTextInput).props.keyboardType).toBe(
      'number-pad',
    );
    expect(create(<Input type="digit" />).root.findByType(RNTextInput).props.keyboardType).toBe(
      'decimal-pad',
    );
  });

  it('renders a secure text entry when password is set', () => {
    const renderer = create(<Input password />);
    expect(getNativeProps(renderer).secureTextEntry).toBe(true);
  });

  it('disables editing when disabled', () => {
    const renderer = create(<Input disabled />);
    expect(getNativeProps(renderer).editable).toBe(false);
  });

  it('auto-focuses when focus is set', () => {
    const renderer = create(<Input focus />);
    expect(getNativeProps(renderer).autoFocus).toBe(true);
  });

  it('maps confirmType to the matching return key type', () => {
    expect(create(<Input confirmType="search" />).root.findByType(RNTextInput).props.returnKeyType).toBe(
      'search',
    );
    expect(create(<Input confirmType="send" />).root.findByType(RNTextInput).props.returnKeyType).toBe(
      'send',
    );
  });

  it('reports focus, blur, and confirm with the current value', () => {
    const onFocus = jest.fn();
    const onBlur = jest.fn();
    const onConfirm = jest.fn();
    const renderer = create(
      <Input defaultValue="hello" onFocus={onFocus} onBlur={onBlur} onConfirm={onConfirm} />,
    );
    const nativeProps = getNativeProps(renderer);

    act(() => {
      nativeProps.onFocus();
    });
    act(() => {
      nativeProps.onBlur();
    });
    act(() => {
      nativeProps.onSubmitEditing({ nativeEvent: { text: 'hello' } });
    });

    expect(onFocus).toHaveBeenCalledWith({ value: 'hello' });
    expect(onBlur).toHaveBeenCalledWith({ value: 'hello' });
    expect(onConfirm).toHaveBeenCalledWith({ value: 'hello' });
  });
});
