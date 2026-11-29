import React, { useEffect, useRef, useState } from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import "./Map.css";
import mapboxgl from "maplibre-gl";
import type { Map as MaplibreMap } from "maplibre-gl";
import { MapController } from "./utils/MapController";
import { useTranslation } from "react-i18next";

// This componet is a bit sad, we don't want to re-initialize the mapbox/deckgl
// and our `mapController` doesn't handle cleanup correctly. So it shouldn't be
// unmounted and re-mounted. We only use the <Map /> in <App /> and made sure
// that the Props are static. We have a warning message when `mapController` is
// created multiple times.
type Props = {
  initialized(mapController: MapController): void;
  note: "THIS SHOULDN'T BE UNMOUNTED";
};

function Map(props: Props): JSX.Element {
  const { i18n } = useTranslation();
  const mapContainer = useRef<HTMLDivElement | null>(null);
  const map = useRef<MaplibreMap | null>(null);
  const initialized = useRef(false);
  const initializing = useRef(false);
  const [mapError, setMapError] = useState<string | null>(null);

  useEffect(() => {
    if (map.current) return;
    if (!mapContainer.current) return;
    console.log("initializing");
    const mapController = MapController.create();
    const mapboxMap = new mapboxgl.Map({
      container: mapContainer.current,
      style: mapController.mapboxStyleURL(),
    });
    mapboxMap.addControl(new mapboxgl.NavigationControl(), "bottom-right");

    const initializeApp = () => {
      if (initialized.current || initializing.current) {
        return;
      }
      initializing.current = true;
      try {
        mapController.registerMap(mapboxMap, i18n.resolvedLanguage);
        i18n.on("languageChanged", (_) => {
          mapController.setResolvedLanguage(i18n.resolvedLanguage);
        });
        mapboxMap.resize();
        initialized.current = true;
        initializing.current = false;
        setMapError(null);
      } catch (error) {
        initializing.current = false;
        console.error(error);
        setMapError(
          error instanceof Error ? error.message : "Map failed to initialize."
        );
        window.setTimeout(initializeApp, 250);
        return;
      }

      // give things a little bit of time
      setTimeout(() => {
        props.initialized(mapController);
      }, 200);
    };

    mapboxMap.on("style.load", initializeApp);
    mapboxMap.on("styledata", initializeApp);
    mapboxMap.on("load", initializeApp);
    window.setTimeout(initializeApp, 0);
    mapboxMap.on("error", (event) => {
      const error = event.error as Error | undefined;
      console.error(error || event);
      setMapError(error?.message || "Map failed to load.");
    });

    map.current = mapboxMap;

    return function cleanup() {
      // TODO: This clean up seems wrong
      // mapController.unregisterMap(mapboxMap);
    };
  }, []);

  return (
    <div className="absolute inset-0">
      <div ref={mapContainer} className="absolute w-full h-full inset-0" />
      {mapError ? (
        <div className="absolute top-4 left-4 z-50 max-w-md rounded bg-white p-3 text-sm text-red-700 shadow">
          {mapError}
        </div>
      ) : null}
      <div className="absolute w-full h-full inset-0 z-10 pointer-events-none"></div>
    </div>
  );
}

export default Map;
