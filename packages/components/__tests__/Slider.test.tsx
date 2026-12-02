import { act, type ReactElement } from 'react';
import { Text } from 'react-native';
import RNSlider from '@react-native-community/slider';
import TestRenderer, { type ReactTestRenderer } from 'react-test-renderer';
import { Slider } from '../src/Slider';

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
  renderer.root.findByType(RNSlider).props;

describe('Slider', () => {
  it('renders with Taro-like defaults', () => {
    const renderer = create(<Slider />);
    expect(getNativeProps(renderer).minimumValue).toBe(0);
    expect(getNativeProps(renderer).maximumValue).toBe(100);
    expect(getNativeProps(renderer).step).toBe(1);
    expect(getNativeProps(renderer).value).toBe(0);
    expect(getNativeProps(renderer).disabled).toBe(false);
  });

  it('passes min, max, and step to the native slider', () => {
    const renderer = create(<Slider min={10} max={50} step={5} />);
    expect(getNativeProps(renderer).minimumValue).toBe(10);
    expect(getNativeProps(renderer).maximumValue).toBe(50);
    expect(getNativeProps(renderer).step).toBe(5);
  });

  it('uses defaultValue for uncontrolled initial state', () => {
    const renderer = create(<Slider defaultValue={25} />);
    expect(getNativeProps(renderer).value).toBe(25);
  });

  it('reflects the value prop in controlled mode', () => {
    const renderer = create(<Slider value={75} />);
    expect(getNativeProps(renderer).value).toBe(75);
  });

  it('passes disabled to the native slider', () => {
    const renderer = create(<Slider disabled />);
    expect(getNativeProps(renderer).disabled).toBe(true);
  });

  it('applies colors to the native slider', () => {
    const renderer = create(
      <Slider
        activeColor="#ff0000"
        backgroundColor="#00ff00"
        blockColor="#0000ff"
      />,
    );
    expect(getNativeProps(renderer).minimumTrackTintColor).toBe('#ff0000');
    expect(getNativeProps(renderer).maximumTrackTintColor).toBe('#00ff00');
    expect(getNativeProps(renderer).thumbTintColor).toBe('#0000ff');
  });

  it('reports the final value through onChange on sliding complete', () => {
    const onChange = jest.fn();
    const renderer = create(<Slider onChange={onChange} />);

    act(() => {
      getNativeProps(renderer).onSlidingComplete(42);
    });

    expect(onChange).toHaveBeenCalledWith({ value: 42 });
  });

  it('updates uncontrolled value and reports changes while sliding', () => {
    const onChanging = jest.fn();
    const renderer = create(<Slider onChanging={onChanging} showValue />);

    act(() => {
      getNativeProps(renderer).onValueChange(30);
    });

    expect(onChanging).toHaveBeenCalledWith({ value: 30 });
    expect(getNativeProps(renderer).value).toBe(30);
    expect(renderer.root.findByType(Text).props.children).toBe(30);
  });
});
