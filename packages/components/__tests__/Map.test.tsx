import { act, type ReactElement } from 'react';
import { Dimensions, Text } from 'react-native';
import TestRenderer, { type ReactTestRenderer } from 'react-test-renderer';
import { Map } from '../src/Map';
import { Callout, Marker } from 'react-native-maps';

const { width, height } = Dimensions.get('window');
const LATITUDE_DELTA = 0.0922;
const LONGITUDE_DELTA = LATITUDE_DELTA * (width / height);

const mockMapViewProps: Array<Record<string, any>> = [];
const mockMarkerProps: Array<Record<string, any>> = [];
const mockCalloutProps: Array<Record<string, any>> = [];
const mockPolylineProps: Array<Record<string, any>> = [];
const mockPolygonProps: Array<Record<string, any>> = [];
const mockCircleProps: Array<Record<string, any>> = [];

// Captures the props each react-native-maps element receives so tests can
// inspect the mapping and drive the native callbacks.
jest.mock('react-native-maps', () => ({
  __esModule: true,
  default: (props: Record<string, any>) => {
    mockMapViewProps.push(props);
    return props.children ?? null;
  },
  Marker: (props: Record<string, any>) => {
    mockMarkerProps.push(props);
    return props.children ?? null;
  },
  Callout: (props: Record<string, any>) => {
    mockCalloutProps.push(props);
    return props.children ?? null;
  },
  Polyline: (props: Record<string, any>) => {
    mockPolylineProps.push(props);
    return null;
  },
  Polygon: (props: Record<string, any>) => {
    mockPolygonProps.push(props);
    return null;
  },
  Circle: (props: Record<string, any>) => {
    mockCircleProps.push(props);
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

const lastMapViewProps = () => mockMapViewProps[mockMapViewProps.length - 1];

const clearCapturedProps = () => {
  mockMapViewProps.length = 0;
  mockMarkerProps.length = 0;
  mockCalloutProps.length = 0;
  mockPolylineProps.length = 0;
  mockPolygonProps.length = 0;
  mockCircleProps.length = 0;
};

beforeEach(clearCapturedProps);

describe('Map', () => {
  it('centers the map region on latitude and longitude with default deltas', () => {
    create(<Map latitude={31.23} longitude={121.47} />);

    expect(lastMapViewProps()).toMatchObject({
      region: {
        latitude: 31.23,
        longitude: 121.47,
        latitudeDelta: LATITUDE_DELTA,
        longitudeDelta: LONGITUDE_DELTA,
      },
      minZoomLevel: 5,
      maxZoomLevel: 18,
    });
  });

  it('defaults to an interactive map without user location', () => {
    create(<Map latitude={0} longitude={0} />);

    expect(lastMapViewProps()).toMatchObject({
      showsUserLocation: false,
      showsCompass: true,
      zoomEnabled: true,
      scrollEnabled: true,
      rotateEnabled: true,
    });
  });

  it('maps the Taro interaction props onto the native map', () => {
    create(
      <Map
        latitude={0}
        longitude={0}
        showLocation
        showCompass={false}
        enableZoom={false}
        enableScroll={false}
        enableRotate={false}
      />,
    );

    expect(lastMapViewProps()).toMatchObject({
      showsUserLocation: true,
      showsCompass: false,
      zoomEnabled: false,
      scrollEnabled: false,
      rotateEnabled: false,
    });
  });

  it('maps markers onto coordinates, titles, icons, and styling', () => {
    const renderer = create(
      <Map
        latitude={0}
        longitude={0}
        markers={[
          {
            id: 1,
            latitude: 31.23,
            longitude: 121.47,
            title: 'The Bund',
            iconPath: 'https://example.com/pin.png',
            rotate: 45,
            alpha: 0.8,
            anchor: { x: 0.5, y: 1 },
          },
          { id: 2, latitude: 31.9, longitude: 120.3, iconPath: '' },
        ]}
      />,
    );

    expect(mockMarkerProps[0]).toMatchObject({
      coordinate: { latitude: 31.23, longitude: 121.47 },
      title: 'The Bund',
      image: { uri: 'https://example.com/pin.png' },
      rotation: 45,
      opacity: 0.8,
      anchor: { x: 0.5, y: 1 },
    });
    expect(mockMarkerProps[1].image).toBeUndefined();
    expect(renderer.root.findAllByType(Marker)).toHaveLength(2);
  });

  it('reports marker presses with the marker id', () => {
    const onMarkerClick = jest.fn();
    create(
      <Map
        latitude={0}
        longitude={0}
        markers={[{ id: 7, latitude: 1, longitude: 2, iconPath: '' }]}
        onMarkerClick={onMarkerClick}
      />,
    );

    act(() => {
      mockMarkerProps[0].onPress();
    });

    expect(onMarkerClick).toHaveBeenCalledWith(7);
  });

  it('renders marker callout content and reports callout presses', () => {
    const onCalloutClick = jest.fn();
    const renderer = create(
      <Map
        latitude={0}
        longitude={0}
        markers={[
          {
            id: 3,
            latitude: 1,
            longitude: 2,
            iconPath: '',
            callout: { content: 'Shanghai', color: '#07c160' },
          },
        ]}
        onCalloutClick={onCalloutClick}
      />,
    );

    const callouts = renderer.root.findAllByType(Callout);
    expect(callouts).toHaveLength(1);
    const calloutTexts = callouts[0]
      .findAllByType(Text)
      .map(text => text.props.children);
    expect(calloutTexts).toContain('Shanghai');

    act(() => {
      mockCalloutProps[0].onPress();
    });
    expect(onCalloutClick).toHaveBeenCalledWith(3);
  });

  it('renders no callout for markers without callout config', () => {
    const renderer = create(
      <Map
        latitude={0}
        longitude={0}
        markers={[{ id: 4, latitude: 1, longitude: 2, iconPath: '' }]}
      />,
    );

    expect(renderer.root.findAllByType(Callout)).toHaveLength(0);
  });

  it('maps polylines, polygons, and circles onto the native overlays', () => {
    const points = [
      { latitude: 1, longitude: 2 },
      { latitude: 3, longitude: 4 },
    ];
    create(
      <Map
        latitude={0}
        longitude={0}
        polyline={[{ points, color: '#1aad19', width: 3 }]}
        polygons={[
          { points, strokeWidth: 2, strokeColor: '#f00', fillColor: '#0f0' },
        ]}
        circles={[
          {
            latitude: 5,
            longitude: 6,
            radius: 100,
            color: '#00f',
            fillColor: '#ff0',
            strokeWidth: 4,
          },
        ]}
      />,
    );

    expect(mockPolylineProps[0]).toMatchObject({
      coordinates: points,
      strokeColor: '#1aad19',
      strokeWidth: 3,
    });
    expect(mockPolygonProps[0]).toMatchObject({
      coordinates: points,
      strokeColor: '#f00',
      strokeWidth: 2,
      fillColor: '#0f0',
    });
    expect(mockCircleProps[0]).toMatchObject({
      center: { latitude: 5, longitude: 6 },
      radius: 100,
      strokeColor: '#00f',
      fillColor: '#ff0',
      strokeWidth: 4,
    });
  });

  it('reports region changes as begin and end caused by drag or update', () => {
    const onRegionChange = jest.fn();
    create(<Map latitude={0} longitude={0} onRegionChange={onRegionChange} />);
    const mapProps = lastMapViewProps();

    act(() => {
      mapProps.onRegionChange({}, { isGesture: true });
      mapProps.onRegionChangeComplete({}, { isGesture: false });
    });

    expect(onRegionChange).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ type: 'begin', causedBy: 'drag' }),
    );
    expect(onRegionChange).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ type: 'end', causedBy: 'update' }),
    );
  });

  it('reports map taps with the tapped coordinate', () => {
    const onClick = jest.fn();
    create(<Map latitude={0} longitude={0} onClick={onClick} />);
    const coordinate = { latitude: 12.3, longitude: 45.6 };

    act(() => {
      lastMapViewProps().onPress({ nativeEvent: { coordinate } });
    });

    expect(onClick).toHaveBeenCalledWith(coordinate);
  });

  it('fires onUpdated when the native map is ready', () => {
    const onUpdated = jest.fn();
    create(<Map latitude={0} longitude={0} onUpdated={onUpdated} />);

    act(() => {
      lastMapViewProps().onMapReady();
    });

    expect(onUpdated).toHaveBeenCalledTimes(1);
  });
});
