import { act, type ReactElement } from 'react';
import { Animated, Text, View } from 'react-native';
import TestRenderer, { type ReactTestRenderer } from 'react-test-renderer';
import { Progress } from '../src/Progress';

// React 19 schedules the initial render asynchronously, so every
// TestRenderer.create call must be wrapped in act() to flush it.
const create = (element: ReactElement): ReactTestRenderer => {
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = TestRenderer.create(element);
  });
  return renderer;
};

afterEach(() => {
  jest.restoreAllMocks();
});

describe('Progress', () => {
  it('renders the bar with Taro-like defaults', () => {
    const renderer = create(<Progress percent={25} />);

    const [, bar] = renderer.root.findAllByType(View);
    expect(bar.props.style[1]).toEqual({
      height: 6,
      backgroundColor: '#EBEBEB',
    });

    const thumb = renderer.root.findByType(Animated.View);
    expect(thumb.props.style[1].backgroundColor).toBe('#09BB07');

    expect(renderer.root.findAllByType(Text)).toHaveLength(0);
  });

  it('shows the percent label when showInfo is set', () => {
    const renderer = create(<Progress percent={50} showInfo />);

    const info = renderer.root.findByType(Text);
    expect(info.props.children).toEqual([50, '%']);
  });

  it('applies custom strokeWidth, colors, and borderRadius', () => {
    const renderer = create(
      <Progress
        percent={40}
        strokeWidth={10}
        activeColor="#ff0000"
        backgroundColor="#00ff00"
        borderRadius={5}
      />,
    );

    const [, bar] = renderer.root.findAllByType(View);
    expect(bar.props.style[1]).toEqual({
      height: 10,
      backgroundColor: '#00ff00',
    });

    const thumb = renderer.root.findByType(Animated.View);
    expect(thumb.props.style[1].backgroundColor).toBe('#ff0000');
    expect(thumb.props.style[1].borderBottomRightRadius).toBe(5);
    expect(thumb.props.style[1].borderTopRightRadius).toBe(5);
  });

  it('animates directly to the percent without looping when not active', () => {
    const loopSpy = jest.spyOn(Animated, 'loop');
    const sequenceSpy = jest.spyOn(Animated, 'sequence');
    const timingSpy = jest.spyOn(Animated, 'timing');

    create(<Progress percent={75} />);

    expect(loopSpy).not.toHaveBeenCalled();
    expect(sequenceSpy).not.toHaveBeenCalled();
    expect(timingSpy).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ toValue: 0.75, duration: 0 }),
    );
  });

  it('loops a sweep animation in indeterminate mode and stops it on unmount', () => {
    const stop = jest.fn();
    const loopSpy = jest.spyOn(Animated, 'loop').mockReturnValue({
      start: jest.fn(),
      stop,
    } as unknown as Animated.CompositeAnimation);
    const timingSpy = jest.spyOn(Animated, 'timing');

    const renderer = create(<Progress percent={30} indeterminate />);

    expect(loopSpy).toHaveBeenCalledTimes(1);
    expect(timingSpy).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        toValue: 1,
        duration: 1000,
        easing: expect.any(Function),
      }),
    );

    act(() => {
      renderer.unmount();
    });
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('replays from zero in backwards active mode and reports onActiveEnd', () => {
    const onActiveEnd = jest.fn();
    let onComplete: (() => void) | undefined;
    const sequenceSpy = jest.spyOn(Animated, 'sequence').mockReturnValue({
      start: (cb?: (() => void) | null) => {
        onComplete = cb ?? undefined;
      },
      stop: jest.fn(),
    } as unknown as Animated.CompositeAnimation);
    const timingSpy = jest.spyOn(Animated, 'timing');

    create(<Progress percent={30} active onActiveEnd={onActiveEnd} />);

    expect(sequenceSpy).toHaveBeenCalledTimes(1);
    expect(timingSpy).toHaveBeenCalledTimes(2);
    expect(timingSpy.mock.calls[0][1]).toEqual(
      expect.objectContaining({ toValue: 0, duration: 0 }),
    );
    expect(timingSpy.mock.calls[1][1]).toEqual(
      expect.objectContaining({ toValue: 0.3, duration: 300 }),
    );

    act(() => {
      onComplete?.();
    });
    expect(onActiveEnd).toHaveBeenCalledWith({ percent: 30 });
  });

  it('animates from the previous percent in forwards active mode', () => {
    const onActiveEnd = jest.fn();
    let onComplete: (() => void) | undefined;
    const sequenceSpy = jest.spyOn(Animated, 'sequence').mockReturnValue({
      start: (cb?: (() => void) | null) => {
        onComplete = cb ?? undefined;
      },
      stop: jest.fn(),
    } as unknown as Animated.CompositeAnimation);
    const timingSpy = jest.spyOn(Animated, 'timing');

    create(
      <Progress
        percent={50}
        active
        activeMode="forwards"
        onActiveEnd={onActiveEnd}
      />,
    );

    expect(sequenceSpy).toHaveBeenCalledTimes(1);
    expect(timingSpy).toHaveBeenCalledTimes(1);
    expect(timingSpy.mock.calls[0][1]).toEqual(
      expect.objectContaining({ toValue: 0.5, duration: 500 }),
    );

    act(() => {
      onComplete?.();
    });
    expect(onActiveEnd).toHaveBeenCalledWith({ percent: 50 });
  });
});
