import {
  act,
  forwardRef as mockForwardRef,
  useImperativeHandle as mockUseImperativeHandle,
  type ReactElement,
} from 'react';
import { View } from 'react-native';
import TestRenderer, { type ReactTestRenderer } from 'react-test-renderer';
import { RichText } from '../src/RichText';

interface MockWebViewProps {
  source?: { html?: string };
  injectedJavaScript?: string;
  scrollEnabled?: boolean;
  scalesPageToFit?: boolean;
  onMessage?: (event: { nativeEvent: { data: string } }) => void;
  onLoadEnd?: () => void;
}

// Captured on every mock render so tests can inspect the WebView props.
let mockLastProps: MockWebViewProps | undefined;
let mockInjectJavaScript: jest.Mock;

jest.mock('react-native-webview', () => ({
  __esModule: true,
  WebView: mockForwardRef((props: MockWebViewProps, ref: any) => {
    mockLastProps = props;
    mockUseImperativeHandle(ref, () => ({
      injectJavaScript: (script: string) => mockInjectJavaScript(script),
    }));
    return null;
  }),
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

const wrapperStyle = (renderer: ReactTestRenderer) =>
  renderer.root.findByType(View).props.style as unknown[];

beforeEach(() => {
  mockLastProps = undefined;
  mockInjectJavaScript = jest.fn();
});

describe('RichText', () => {
  it('embeds the html prop inside the WebView document', () => {
    create(<RichText html="<p>hello nebula</p>" />);
    expect(mockLastProps).toBeDefined();
    expect(mockLastProps!.source!.html).toContain('<p>hello nebula</p>');
    expect(mockLastProps!.source!.html).toContain('<!DOCTYPE html>');
  });

  it('starts with zero height before the WebView reports its content height', () => {
    const renderer = create(<RichText html="<p>hello</p>" />);
    expect(wrapperStyle(renderer)[0]).toMatchObject({
      height: 0,
      width: '100%',
    });
  });

  it('grows to the height reported through onMessage', () => {
    const renderer = create(<RichText html="<p>hello</p>" />);
    act(() => {
      mockLastProps!.onMessage!({ nativeEvent: { data: '460' } });
    });
    expect(wrapperStyle(renderer)[0]).toMatchObject({ height: 460 });
  });

  it('ignores invalid or non-positive height messages', () => {
    const renderer = create(<RichText html="<p>hello</p>" />);
    act(() => {
      mockLastProps!.onMessage!({ nativeEvent: { data: '0' } });
      mockLastProps!.onMessage!({ nativeEvent: { data: 'not-a-number' } });
    });
    expect(wrapperStyle(renderer)[0]).toMatchObject({ height: 0 });
  });

  it('configures the WebView for embedded non-scrollable content', () => {
    create(<RichText html="<p>hello</p>" />);
    expect(mockLastProps!.scrollEnabled).toBe(false);
    expect(mockLastProps!.scalesPageToFit).toBe(false);
    expect(mockLastProps!.injectedJavaScript).toContain(
      'window.ReactNativeWebView.postMessage',
    );
  });

  it('injects a scrollHeight reporter when the WebView finishes loading', () => {
    create(<RichText html="<p>hello</p>" />);
    act(() => {
      mockLastProps!.onLoadEnd!();
    });
    expect(mockInjectJavaScript).toHaveBeenCalledTimes(1);
    expect(mockInjectJavaScript).toHaveBeenCalledWith(
      expect.stringContaining('document.body.scrollHeight'),
    );
  });

  it('applies custom style on top of the measured-size wrapper', () => {
    const renderer = create(
      <RichText html="<p>hello</p>" style={{ backgroundColor: 'red' }} />,
    );
    expect(wrapperStyle(renderer)).toContainEqual({ backgroundColor: 'red' });
  });
});
