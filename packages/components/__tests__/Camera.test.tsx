import { act, type ReactElement } from 'react';
import { Text, View } from 'react-native';
import TestRenderer, { type ReactTestRenderer } from 'react-test-renderer';
import { Camera } from '../src/Camera';

let mockHasPermission = false;
let mockRequestPermission = jest.fn<Promise<boolean>, []>();
let mockDevice: Record<string, unknown> | null = null;
let mockDevicePosition: string | undefined;
const mockRNCameraProps: Array<Record<string, any>> = [];
const mockCodeScannerOptions: Array<{
  codeTypes: string[];
  onCodeScanned: (codes: Array<{ value: string; type: string }>) => void;
}> = [];
const mockCodeScanners: Array<unknown> = [];

// Captures the props the vision-camera element receives and lets tests drive
// permission, device, code scanning, and error callbacks.
jest.mock('react-native-vision-camera', () => {
  const captureRNCameraProps = (props: Record<string, any>) => {
    mockRNCameraProps.push(props);
    return props.children ?? null;
  };
  return {
    __esModule: true,
    default: captureRNCameraProps,
    // The component imports the camera view as a named export.
    Camera: captureRNCameraProps,
    useCameraPermission: () => ({
      hasPermission: mockHasPermission,
      requestPermission: mockRequestPermission,
    }),
    useCameraDevice: (position: string) => {
      mockDevicePosition = position;
      return mockDevice;
    },
    useCodeScanner: (options: {
      codeTypes: string[];
      onCodeScanned: (codes: Array<{ value: string; type: string }>) => void;
    }) => {
      mockCodeScannerOptions.push(options);
      const codeScanner = { options };
      mockCodeScanners.push(codeScanner);
      return codeScanner;
    },
  };
});

// React 19 schedules the initial render asynchronously, so every
// TestRenderer.create call must be wrapped in act() to flush it.
const create = (element: ReactElement): ReactTestRenderer => {
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = TestRenderer.create(element);
  });
  return renderer;
};

const createAsync = async (
  element: ReactElement,
): Promise<ReactTestRenderer> => {
  let renderer!: ReactTestRenderer;
  await act(async () => {
    renderer = TestRenderer.create(element);
  });
  return renderer;
};

const lastRNCameraProps = () => mockRNCameraProps[mockRNCameraProps.length - 1];

beforeEach(() => {
  mockHasPermission = false;
  mockRequestPermission = jest.fn().mockResolvedValue(true);
  mockDevice = null;
  mockDevicePosition = undefined;
  mockRNCameraProps.length = 0;
  mockCodeScannerOptions.length = 0;
  mockCodeScanners.length = 0;
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('Camera', () => {
  it('requests camera permission on mount and shows the no-access placeholder', () => {
    const renderer = create(<Camera />);

    expect(mockRequestPermission).toHaveBeenCalledTimes(1);

    const texts = renderer.root.findAllByType(Text);
    expect(texts).toHaveLength(1);
    expect(texts[0].props.children).toBe('No access to camera');
    expect(mockRNCameraProps).toHaveLength(0);
  });

  it('reports PERMISSION_DENIED when the user rejects the permission request', async () => {
    const onError = jest.fn();
    mockRequestPermission = jest.fn().mockResolvedValue(false);

    await createAsync(<Camera onError={onError} />);

    expect(onError).toHaveBeenCalledWith({
      message: 'Camera permission denied',
      code: 'PERMISSION_DENIED',
    });
  });

  it('reports PERMISSION_ERROR when the permission request throws', async () => {
    const onError = jest.fn();
    const failure = new Error('permission request failed');
    mockRequestPermission = jest.fn().mockRejectedValue(failure);

    await createAsync(<Camera onError={onError} />);

    expect(onError).toHaveBeenCalledWith({
      message: 'permission request failed',
      code: 'PERMISSION_ERROR',
      nativeError: failure,
    });
  });

  it('does not request permission again when it is already granted', () => {
    mockHasPermission = true;
    mockDevice = { maxZoom: 6 };

    create(<Camera />);

    expect(mockRequestPermission).not.toHaveBeenCalled();
    expect(mockRNCameraProps).toHaveLength(1);
  });

  it('shows the no-device placeholder when no camera is available', () => {
    mockHasPermission = true;

    const renderer = create(<Camera />);

    const texts = renderer.root.findAllByType(Text);
    expect(texts).toHaveLength(1);
    expect(texts[0].props.children).toBe('No camera device found');
    expect(mockRNCameraProps).toHaveLength(0);
  });

  it('renders the native camera with the selected device and maps flash to torch', () => {
    mockHasPermission = true;
    const device = { maxZoom: 8 };
    mockDevice = device;

    const renderer = create(
      <Camera devicePosition="front" flash="on" style={{ height: 200 }} />,
    );

    expect(mockDevicePosition).toBe('front');
    expect(lastRNCameraProps()).toMatchObject({
      device,
      isActive: true,
      torch: 'on',
      codeScanner: undefined,
    });

    const [container] = renderer.root.findAllByType(View);
    expect(container.props.style[1]).toEqual({ height: 200 });

    // React to the flash prop through a re-render.
    act(() => {
      renderer.update(<Camera devicePosition="front" flash="auto" />);
    });
    expect(lastRNCameraProps()).toMatchObject({ torch: 'off' });

    act(() => {
      renderer.update(<Camera devicePosition="front" flash="torch" />);
    });
    expect(lastRNCameraProps()).toMatchObject({ torch: 'on' });
  });

  it('attaches the code scanner only in scanCode mode and reports scanned codes', () => {
    mockHasPermission = true;
    mockDevice = { maxZoom: 4 };
    const onScanCode = jest.fn();

    const renderer = create(<Camera mode="scanCode" onScanCode={onScanCode} />);

    expect(lastRNCameraProps().codeScanner).toBe(
      mockCodeScanners[mockCodeScanners.length - 1],
    );
    expect(mockCodeScannerOptions[0].codeTypes).toEqual(['qr', 'ean-13']);

    act(() => {
      mockCodeScannerOptions[0].onCodeScanned([
        { value: 'nebula', type: 'qr' },
        { value: 'ignored', type: 'ean-13' },
      ]);
    });
    expect(onScanCode).toHaveBeenCalledTimes(1);
    expect(onScanCode).toHaveBeenCalledWith({
      result: 'nebula',
      type: 'qr',
      charSet: '',
      rawData: 'nebula',
      fullResult: 'nebula',
    });

    // Empty scan batches must not emit a callback.
    act(() => {
      mockCodeScannerOptions[0].onCodeScanned([]);
    });
    expect(onScanCode).toHaveBeenCalledTimes(1);

    // Preview mode must not attach a scanner.
    act(() => {
      renderer.update(<Camera onScanCode={onScanCode} />);
    });
    expect(lastRNCameraProps().codeScanner).toBeUndefined();
    expect(onScanCode).toHaveBeenCalledTimes(1);
  });

  it('reports initialization with the device max zoom', () => {
    mockHasPermission = true;
    mockDevice = { maxZoom: 12 };
    const onInitDone = jest.fn();

    create(<Camera onInitDone={onInitDone} />);

    act(() => {
      lastRNCameraProps().onInitialized();
    });
    expect(onInitDone).toHaveBeenCalledWith({ maxZoom: 12 });
  });

  it('forwards native camera errors and tolerates non-error values', () => {
    mockHasPermission = true;
    mockDevice = { maxZoom: 2 };
    const onError = jest.fn();

    create(<Camera onError={onError} />);

    const failure = new Error('capture failed');
    act(() => {
      lastRNCameraProps().onError(failure);
    });
    expect(onError).toHaveBeenCalledWith({
      message: 'capture failed',
      nativeError: failure,
    });

    act(() => {
      lastRNCameraProps().onError('boom');
    });
    expect(onError).toHaveBeenCalledWith({
      message: 'Unknown error',
      nativeError: 'boom',
    });
    expect(onError).toHaveBeenCalledTimes(2);
  });

  it('renders children on top of the camera preview', () => {
    mockHasPermission = true;
    mockDevice = { maxZoom: 1 };

    const renderer = create(
      <Camera>
        <Text>scan overlay</Text>
      </Camera>,
    );

    const texts = renderer.root.findAllByType(Text);
    expect(texts).toHaveLength(1);
    expect(texts[0].props.children).toBe('scan overlay');
  });
});
