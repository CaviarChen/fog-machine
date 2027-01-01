import { parseTrackFile, tracksToFogMap } from "../utils/TrackFile";
import { FogMap } from "../utils/FogMap";

test("parses GPX tracks and routes, filtering invalid points", () => {
  const tracks = parseTrackFile(
    "walk.gpx",
    `<?xml version="1.0"?>
    <gpx xmlns="http://www.topografix.com/GPX/1/1">
      <trk>
        <trkseg>
          <trkpt lat="37.1" lon="-122.1" />
          <trkpt lat="37.15" />
          <trkpt lat="90" lon="0" />
          <trkpt lat="37.2" lon="-122.2" />
        </trkseg>
      </trk>
      <rte>
        <rtept lat="38.1" lon="-123.1" />
        <rtept lat="38.2" lon="-123.2" />
      </rte>
    </gpx>`
  );

  expect(tracks).toEqual([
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

test("parses KML LineString and gx:Track coordinates", () => {
  const tracks = parseTrackFile(
    "tracks.kml",
    `<?xml version="1.0"?>
    <kml xmlns="http://www.opengis.net/kml/2.2" xmlns:gx="http://www.google.com/kml/ext/2.2">
      <Document>
        <Placemark>
          <LineString>
            <coordinates>
              -122.1,37.1,0 ,37.15,0 -122.2,37.2,0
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

  expect(tracks).toEqual([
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

test("merges overlapping blocks, separate tiles, and lng=180", () => {
  const existingMap = FogMap.empty.addLine(
    -122.4194,
    37.7749,
    -122.4184,
    37.7749
  );
  const importedMap = tracksToFogMap([
    [
      [-122.4194, 37.7749],
      [-122.4194, 37.7755],
    ],
    [
      [2.2945, 48.8584],
      [2.3045, 48.8684],
    ],
    [
      [180, 0],
      [179.99, 0],
    ],
  ]);

  const merged = existingMap.merge(importedMap);

  const [sfTileKey] = Object.keys(existingMap.tiles);
  const [sfBlockKey] = Object.keys(existingMap.tiles[sfTileKey].blocks);
  const existingBlock = existingMap.tiles[sfTileKey].blocks[sfBlockKey];
  const importedBlock = importedMap.tiles[sfTileKey].blocks[sfBlockKey];
  const mergedBlock = merged.tiles[sfTileKey].blocks[sfBlockKey];

  expect(importedBlock).toBeDefined();
  expect(mergedBlock.visitedCount()).toBeGreaterThan(
    existingBlock.visitedCount()
  );
  for (let i = 0; i < mergedBlock.bitmap.byteLength; i++) {
    expect(mergedBlock.bitmap[i]).toBe(
      existingBlock.bitmap[i] | importedBlock.bitmap[i]
    );
  }

  expect(Object.keys(merged.tiles).length).toBe(3);
  expect(merged.tiles[FogMap.makeKeyXY(511, 256)]).toBeDefined();
  expect(merged.tiles[FogMap.makeKeyXY(512, 256)]).toBeUndefined();
  expect(merged.merge(importedMap)).toBe(merged);
});

export {};
