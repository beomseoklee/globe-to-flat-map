import { geoEquirectangular, geoPath } from "d3-geo";
import { expect, test } from "vitest";
import { cities } from "./places";
import { distanceKm, formatLonLat, routeLine, type LonLat } from "./route";

const london: LonLat = [-0.128, 51.507];
const vancouver: LonLat = [-123.121, 49.283];
const tokyo: LonLat = [139.692, 35.69];
const losAngeles: LonLat = [-118.244, 34.052];

// One pixel per degree, with longitude 0 and latitude 0 at (180, 90).
const flat = geoPath(geoEquirectangular().scale(180 / Math.PI).translate([180, 90]));

test("London to Vancouver is about 7,580 km", () => {
  expect(distanceKm(london, vancouver)).toBeGreaterThan(7550);
  expect(distanceKm(london, vancouver)).toBeLessThan(7610);
});

test("London to Vancouver bends far north on the flat map", () => {
  const [[, top]] = flat.bounds(routeLine(london, vancouver));
  expect(90 - top).toBeGreaterThan(65);
});

test("a line along the equator stays straight", () => {
  const [[, top], [, bottom]] = flat.bounds(routeLine([0, 0], [90, 0]));
  expect(bottom - top).toBeCloseTo(0);
});

test("a Pacific crossing leaves one map edge and returns at the other", () => {
  const d = flat(routeLine(tokyo, losAngeles))!;
  expect(d.match(/M/g)).toHaveLength(2);
});

test("a map centred on the Pacific shows a Pacific crossing in one piece", () => {
  const pacific = geoPath(geoEquirectangular().rotate([180, 0]));
  expect(pacific(routeLine(tokyo, losAngeles))!.match(/M/g)).toHaveLength(1);
});

test("only routes that cross the map edge are cut, for every pair of cities", () => {
  for (const a of cities) {
    for (const b of cities) {
      if (a === b) continue;
      // The short way round crosses longitude 180 when the longitudes are over 180 apart.
      const crossesEdge = Math.abs(a.at[0] - b.at[0]) > 180;
      const pieces = flat(routeLine(a.at, b.at))!.match(/M/g)!.length;
      expect(pieces, `${a.name} to ${b.name}`).toBe(crossesEdge ? 2 : 1);
    }
  }
});

test("a partial line stops part of the way along", () => {
  const { coordinates } = routeLine(london, vancouver, 0.5);
  const mid = coordinates[1] as LonLat;
  expect(distanceKm(london, mid)).toBeCloseTo(distanceKm(london, vancouver) / 2);
});

test("coordinates are written with hemispheres", () => {
  expect(formatLonLat(vancouver)).toBe("49.3°N 123.1°W");
  expect(formatLonLat([151.209, -33.869])).toBe("33.9°S 151.2°E");
});
