import { act, type ReactElement } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import TestRenderer, { type ReactTestRenderer } from 'react-test-renderer';
import { Swiper } from '../src/Swiper';

interface MockCarouselViewProps {
  loop?: boolean;
  width?: number;
  height?: number;
  vertical?: boolean;
  autoPlay?: boolean;
  autoPlayInterval?: number;
  data?: unknown[];
  defaultIndex?: number;
  onSnapToItem?: (index: number) => void;
}

// Captured on every mock render so tests can inspect and trigger the
// underlying reanimated carousel instance.
let mockCarouselProps: MockCarouselViewProps | undefined;

jest.mock('react-native-reanimated-carousel', () => ({
  __esModule: true,
  default: (props: MockCarouselViewProps) => {
    mockCarouselProps = props;
    return null;
  },
}));

// React 19 schedules the initial render asynchronously, so every
// TestRenderer.create call must be wrapped in act() to flush it.
const create = (element: ReactElement): ReactTestRenderer => {
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = TestRenderer.create(element);
  });
  return renderer;
};

// The carousel view is only mounted once the wrapper reports a non-zero
// layout, so tests simulate that measurement before asserting on it.
const fireLayout = (
  renderer: ReactTestRenderer,
  size = { width: 320, height: 200 },
) => {
  const view = renderer.root.find(
    node => typeof node.props.onLayout === 'function',
  );
  act(() => {
    view.props.onLayout({ nativeEvent: { layout: size } });
  });
};

const countDotsWithColor = (renderer: ReactTestRenderer, color: string) =>
  renderer.root.findAll(
    node =>
      node.type === 'View' &&
      StyleSheet.flatten(node.props.style)?.backgroundColor === color,
  ).length;

const Item = () => <View />;

describe('Swiper', () => {
  it('shows a hint when rendered without children', () => {
    const renderer = create(<Swiper />);
    expect(renderer.root.findByType(Text).props.children).toContain(
      'You are supposed to add children inside Carousel',
    );
  });

  it('passes Taro-like defaults to the underlying carousel', () => {
    const renderer = create(
      <Swiper>
        <Item />
        <Item />
      </Swiper>,
    );
    fireLayout(renderer);

    expect(mockCarouselProps?.loop).toBe(false);
    expect(mockCarouselProps?.vertical).toBe(false);
    expect(mockCarouselProps?.autoPlay).toBe(false);
    expect(mockCarouselProps?.autoPlayInterval).toBe(5000);
    expect(mockCarouselProps?.defaultIndex).toBe(0);
    expect(mockCarouselProps?.data).toHaveLength(2);
  });

  it('maps circular, vertical, autoplay, current, and interval props', () => {
    const renderer = create(
      <Swiper current={2} interval={3000} autoplay circular vertical>
        <Item />
        <Item />
        <Item />
      </Swiper>,
    );
    fireLayout(renderer);

    expect(mockCarouselProps?.loop).toBe(true);
    expect(mockCarouselProps?.vertical).toBe(true);
    expect(mockCarouselProps?.autoPlay).toBe(true);
    expect(mockCarouselProps?.autoPlayInterval).toBe(3000);
    expect(mockCarouselProps?.defaultIndex).toBe(2);
    expect(mockCarouselProps?.data).toHaveLength(3);
  });

  it('renders the default indicator dots with the configured colors', () => {
    const renderer = create(
      <Swiper indicatorColor="#123456" indicatorActiveColor="#654321">
        <Item />
        <Item />
        <Item />
      </Swiper>,
    );

    // The active dot takes the active color; the remaining dots take the base color.
    expect(countDotsWithColor(renderer, '#654321')).toBe(1);
    expect(countDotsWithColor(renderer, '#123456')).toBe(2);
  });

  it('hides the indicator dots when indicatorDots is false', () => {
    const renderer = create(
      <Swiper indicatorDots={false}>
        <Item />
        <Item />
      </Swiper>,
    );

    expect(countDotsWithColor(renderer, 'rgba(0,0,0,0.3)')).toBe(0);
  });

  it('reports the snapped index through onChange and onAnimationFinish', () => {
    const onChange = jest.fn();
    const onAnimationFinish = jest.fn();
    const renderer = create(
      <Swiper onChange={onChange} onAnimationFinish={onAnimationFinish}>
        <Item />
        <Item />
      </Swiper>,
    );
    fireLayout(renderer);

    act(() => {
      mockCarouselProps?.onSnapToItem?.(1);
    });

    expect(onChange).toHaveBeenCalledWith({ current: 1 });
    expect(onAnimationFinish).toHaveBeenCalledWith({ current: 1 });
  });
});
