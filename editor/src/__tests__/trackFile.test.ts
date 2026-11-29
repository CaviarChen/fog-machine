import { parseTrackFile, trackFilesToFogMap } from "../utils/TrackFile";
import { FogMap } from "../utils/FogMap";
import { MapController } from "../utils/MapController";

jest.mock("maplibre-gl", () => ({
  __esModule: true,
  default: {
    LngLat: class {},
  },
}));

jest.mock("@mapbox/mapbox-gl-draw", () => jest.fn());

test("parses GPX track segments and routes", () => {
  const parsed = parseTrackFile(
    "walk.gpx",
    `<?xml version="1.0"?>
    <gpx>
      <trk>
        <trkseg>
          <trkpt lat="37.1" lon="-122.1" />
          <trkpt lat="37.2" lon="-122.2" />
        </trkseg>
      </trk>
      <rte>
        <rtept lat="38.1" lon="-123.1" />
        <rtept lat="38.2" lon="-123.2" />
      </rte>
    </gpx>`
  );

  expect(parsed).toEqual({
    name: "walk.gpx",
    tracks: [
      [
        [-122.1, 37.1],
        [-122.2, 37.2],
      ],
      [
        [-123.1, 38.1],
        [-123.2, 38.2],
      ],
    ],
  });
});

test("parses KML LineString and gx:Track coordinates", () => {
  const parsed = parseTrackFile(
    "tracks.kml",
    `<?xml version="1.0"?>
    <kml xmlns="http://www.opengis.net/kml/2.2" xmlns:gx="http://www.google.com/kml/ext/2.2">
      <Document>
        <Placemark>
          <LineString>
            <coordinates>
              -122.1,37.1,0 -122.2,37.2,0
            </coordinates>
          </LineString>
        </Placemark>
        <Placemark>
          <gx:Track>
            <gx:coord>-123.1 38.1 0</gx:coord>
            <gx:coord>-123.2 38.2 0</gx:coord>
          </gx:Track>
        </Placemark>
      </Document>
    </kml>`
  );

  expect(parsed.tracks).toEqual([
    [
      [-122.1, 37.1],
      [-122.2, 37.2],
    ],
    [
      [-123.1, 38.1],
      [-123.2, 38.2],
    ],
  ]);
});

test("rejects files without supported track geometry", () => {
  expect(() => parseTrackFile("empty.gpx", "<gpx />")).toThrow(
    "does not contain"
  );
});

test("merges imported tracks into the current fog database", () => {
  const mapController = MapController.create();
  const existingMap = FogMap.empty.addLine(2.2945, 48.8584, 2.3045, 48.8684);
  const importedMap = trackFilesToFogMap([
    {
      name: "walk.gpx",
      tracks: [
        [
          [-122.4194, 37.7749],
          [-122.4094, 37.7849],
        ],
      ],
    },
  ]);

  mapController.replaceFogMap(existingMap);
  mapController.mergeFogMap(importedMap);

  expect(Object.keys(mapController.fogMap.tiles).length).toBeGreaterThan(
    Object.keys(existingMap.tiles).length
  );
  expect(mapController.historyManager.canUndo()).toBe(true);

  mapController.undo();
  expect(mapController.fogMap).toBe(existingMap);
});

export {};
