import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

// Leaflet's default marker images are referenced from its CSS, which
// bundlers like Vite can't resolve. Importing the images explicitly gives
// Vite real file URLs to use instead.
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

const venueIcon = L.icon({
    iconUrl: markerIcon,
    iconRetinaUrl: markerIcon2x,
    shadowUrl: markerShadow,
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41]
});

// OpenStreetMap's standard tiles. Attribution is required by the OSM tile
// usage policy (https://operations.osmfoundation.org/policies/tiles/)
// and is shown in the map's bottom-right corner.
const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const TILE_ATTRIBUTION =
    '&copy; <a href="https://www.openstreetmap.org/copyright">' +
    "OpenStreetMap</a> contributors";

// Street level: close enough to place the pin on a building entrance.
const DETAIL_ZOOM = 17;

/*
 * An interactive map with one draggable marker for the venue's location.
 *
 * position:          { latitude, longitude } to show the marker at.
 * onPositionChange:  called with { latitude, longitude } when the owner
 *                    drags the marker or clicks somewhere on the map.
 *
 * When `position` changes from outside (e.g. a new address search
 * result), the map re-centres on it.
 */
export default function LocationPicker({ position, onPositionChange }) {
    const containerRef = useRef(null);
    const mapRef = useRef(null);
    const markerRef = useRef(null);

    // Always call the latest callback without recreating the map.
    const onChangeRef = useRef(onPositionChange);

    useEffect(() => {
        onChangeRef.current = onPositionChange;
    }, [onPositionChange]);

    // Create the map once, when the component appears.
    useEffect(() => {
        const start = [position.latitude, position.longitude];

        const map = L.map(containerRef.current, {
            center: start,
            zoom: DETAIL_ZOOM
        });

        L.tileLayer(TILE_URL, {
            maxZoom: 19,
            attribution: TILE_ATTRIBUTION
        }).addTo(map);

        const marker = L.marker(start, {
            icon: venueIcon,
            draggable: true,
            autoPan: true,
            title: "Venue location (drag to adjust)",
            keyboard: true
        }).addTo(map);

        marker.bindTooltip("Your venue's exact location", {
            direction: "top",
            offset: [0, -36]
        });

        function reportPosition(latLng) {
            onChangeRef.current?.({
                latitude: roundCoordinate(latLng.lat),
                longitude: roundCoordinate(latLng.lng)
            });
        }

        // Dragging the pin is the main way to fine-tune the location.
        marker.on("dragend", () => reportPosition(marker.getLatLng()));

        // Clicking the map also moves the pin there.
        map.on("click", (event) => {
            marker.setLatLng(event.latlng);
            reportPosition(event.latlng);
        });

        // Leaflet needs to be told when its container changes size
        // (e.g. window resize, phone rotation), or tiles render wrongly.
        const resizeObserver = new ResizeObserver(() => map.invalidateSize());
        resizeObserver.observe(containerRef.current);

        mapRef.current = map;
        markerRef.current = marker;

        return () => {
            resizeObserver.disconnect();
            map.remove();
            mapRef.current = null;
            markerRef.current = null;
        };
        // The map is created once; later position changes are handled by
        // the effect below rather than rebuilding the whole map.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Move the marker (and re-centre) when the position changes from
    // outside, for example when the owner picks a search result.
    useEffect(() => {
        const map = mapRef.current;
        const marker = markerRef.current;

        if (!map || !marker) {
            return;
        }

        const target = L.latLng(position.latitude, position.longitude);

        if (!marker.getLatLng().equals(target)) {
            marker.setLatLng(target);
            map.setView(target, Math.max(map.getZoom(), DETAIL_ZOOM));
        }
    }, [position.latitude, position.longitude]);

    return (
        <div
            ref={containerRef}
            className="location-picker-map"
            role="application"
            aria-label="Map. Drag the pin, or click the map, to set your venue's location."
        />
    );
}

// 6 decimal places (about 0.1 m), matching the database column.
function roundCoordinate(value) {
    return Math.round(value * 1e6) / 1e6;
}
