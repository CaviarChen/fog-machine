import { FogMap } from "./FogMap";

export type TrackPoint = [number, number];
export type TrackLine = TrackPoint[];

const MAX_MERCATOR_LAT = (Math.atan(Math.sinh(Math.PI)) * 180) / Math.PI;

function parseCoordinate(value: string | null | undefined): number {
  if (!value || value.trim() === "") {
    return NaN;
  }
  return Number(value);
}

function isValidPoint(lng: number, lat: number): boolean {
  return (
    Number.isFinite(lng) &&
    Number.isFinite(lat) &&
    lng >= -180 &&
    lng <= 180 &&
    lat >= -MAX_MERCATOR_LAT &&
    lat <= MAX_MERCATOR_LAT
  );
}

function elementChildrenByLocalName(
  element: Element | Document,
  localName: string
): Element[] {
  return Array.from(element.getElementsByTagNameNS("*", localName));
}

function parseXml(filename: string, content: string): Document {
  const parser = new DOMParser();
  const doc = parser.parseFromString(content, "application/xml");
  const parserErrors = doc.getElementsByTagName("parsererror");
  if (parserErrors.length > 0) {
    throw new Error(`${filename} is not valid XML.`);
  }
  return doc;
}

function normalizeTrack(points: TrackPoint[]): TrackLine | null {
  const validPoints = points.filter(([lng, lat]) => isValidPoint(lng, lat));
  return validPoints.length >= 2 ? validPoints : null;
}

function parseGpx(doc: Document): TrackLine[] {
  const tracks: TrackLine[] = [];

  const tagPairs: [string, string][] = [
    ["trkseg", "trkpt"],
    ["rte", "rtept"],
  ];
  tagPairs.forEach(([containerTag, pointTag]) => {
    elementChildrenByLocalName(doc, containerTag).forEach((container) => {
      const points = elementChildrenByLocalName(container, pointTag).map(
        (point) =>
          [
            parseCoordinate(point.getAttribute("lon")),
            parseCoordinate(point.getAttribute("lat")),
          ] as TrackPoint
      );
      const track = normalizeTrack(points);
      if (track) {
        tracks.push(track);
      }
    });
  });

  return tracks;
}

function parseKmlCoordinates(text: string): TrackLine | null {
  const points = text
    .trim()
    .split(/\s+/)
    .map((tuple) => {
      const [lng, lat] = tuple.split(",");
      return [parseCoordinate(lng), parseCoordinate(lat)] as TrackPoint;
    });
  return normalizeTrack(points);
}

function parseKmlGxTrack(trackElement: Element): TrackLine | null {
  const points = elementChildrenByLocalName(trackElement, "coord").map(
    (coord) => {
      const [lng, lat] = (coord.textContent || "").trim().split(/\s+/);
      return [parseCoordinate(lng), parseCoordinate(lat)] as TrackPoint;
    }
  );
  return normalizeTrack(points);
}

function parseKml(doc: Document): TrackLine[] {
  const tracks: TrackLine[] = [];

  elementChildrenByLocalName(doc, "LineString").forEach((lineString) => {
    const coordinates = elementChildrenByLocalName(
      lineString,
      "coordinates"
    )[0];
    const track = parseKmlCoordinates(coordinates?.textContent || "");
    if (track) {
      tracks.push(track);
    }
  });

  elementChildrenByLocalName(doc, "Track").forEach((trackElement) => {
    const track = parseKmlGxTrack(trackElement);
    if (track) {
      tracks.push(track);
    }
  });

  return tracks;
}

export function parseTrackFile(filename: string, content: string): TrackLine[] {
  const doc = parseXml(filename, content);
  const rootName = doc.documentElement.localName.toLowerCase();
  const extension = filename.split(".").pop()?.toLowerCase();
  let tracks: TrackLine[];

  if (rootName === "gpx" || extension === "gpx") {
    tracks = parseGpx(doc);
  } else if (rootName === "kml" || extension === "kml") {
    tracks = parseKml(doc);
  } else {
    throw new Error(`${filename} is not a KML or GPX file.`);
  }

  if (tracks.length === 0) {
    throw new Error(`${filename} does not contain any supported tracks.`);
  }

  return tracks;
}

export function tracksToFogMap(tracks: readonly TrackLine[]): FogMap {
  let nextMap = FogMap.empty;
  tracks.forEach((track) => {
    for (let index = 1; index < track.length; index += 1) {
      const [startLng, startLat] = track[index - 1];
      const [endLng, endLat] = track[index];
      // TODO: Handle antimeridian crossings instead of drawing the long way around.
      nextMap = nextMap.addLine(startLng, startLat, endLng, endLat);
    }
  });
  return nextMap;
}
