import {
  geoDistance,
  geoGraticule10,
  geoOrthographic,
  geoPath,
  geoProjection,
  type GeoProjection,
} from "d3-geo";
import { feature, mesh } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import atlas from "world-atlas/countries-50m.json";
import { cities } from "./places";
import { distanceKm, formatLonLat, routeLine, type LonLat } from "./route";

interface Place {
  name: string;
  at: LonLat;
}

const topology = atlas as unknown as Topology<{
  countries: GeometryCollection;
  land: GeometryCollection;
}>;
const land = feature(topology, topology.objects.land);
const borders = mesh(topology, topology.objects.countries, (a, b) => a !== b);
const graticule = geoGraticule10();

const colors = {
  ocean: "#cfe2e8",
  grid: "#b5ced6",
  land: "#fbfaf4",
  coast: "#7c98a2",
  border: "#c3ccc8",
  ink: "#16323f",
  route: "#c8321f",
};
const FONT = '"Avenir Next", Avenir, "Segoe UI", system-ui, sans-serif';
const CLICK_SLOP_PX = 5;
const CITY_SNAP_PX = 12;
const MAX_ZOOM = 8;

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const globeCanvas = byId<HTMLCanvasElement>("globe");
const flatCanvas = byId<HTMLCanvasElement>("flat");
const showButton = byId<HTMLButtonElement>("show");
const clearButton = byId<HTMLButtonElement>("clear");
const status = byId("status");

const globe = geoOrthographic().clipAngle(90).precision(0.3).rotate([60, -50]);
/**
 * Equirectangular, with longitudes narrowed so the map is 3:2 instead of 2:1.
 * That makes it as tall as the globe beside it, and shapes are truest around
 * 41° north and south instead of at the equator. The ratio matches style.css.
 */
const FLAT_LONGITUDE_SCALE = 0.75;
const flat = geoProjection((lambda, phi) => [lambda * FLAT_LONGITUDE_SCALE, phi]).precision(0.1);

let picked: Place[] = [];
let zoom = 1;
/** How much of the route the flat map shows: 0 is hidden, 1 is all of it. */
let flatProgress = 0;
let animation = 0;

const globeSize = () => globeCanvas.clientWidth;

/** Sizes the canvas for the screen's pixel density and clears it. */
function prepare(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ratio = window.devicePixelRatio || 1;
  const width = Math.round(canvas.clientWidth * ratio);
  const height = Math.round(canvas.clientHeight * ratio);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
  return ctx;
}

function drawWorld(ctx: CanvasRenderingContext2D, projection: GeoProjection) {
  const path = geoPath(projection, ctx);
  ctx.beginPath();
  path({ type: "Sphere" });
  ctx.fillStyle = colors.ocean;
  ctx.fill();

  ctx.beginPath();
  path(graticule);
  ctx.lineWidth = 0.75;
  ctx.strokeStyle = colors.grid;
  ctx.stroke();

  ctx.beginPath();
  path(land);
  ctx.fillStyle = colors.land;
  ctx.fill();
  ctx.strokeStyle = colors.coast;
  ctx.stroke();

  ctx.beginPath();
  path(borders);
  ctx.strokeStyle = colors.border;
  ctx.stroke();
}

function drawRoute(ctx: CanvasRenderingContext2D, projection: GeoProjection, fraction: number) {
  if (picked.length < 2 || fraction <= 0) return;
  ctx.beginPath();
  geoPath(projection, ctx)(routeLine(picked[0].at, picked[1].at, fraction));
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = colors.route;
  ctx.stroke();
}

type Box = [left: number, top: number, right: number, bottom: number];

const overlaps = (a: Box, b: Box) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

/**
 * Writes a label beside its point, on the first side that is free, and records
 * its box in `taken`. A strong label is always written. Others are left out
 * when no side is free, and appear once the globe is zoomed in.
 */
function drawLabel(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, strong: boolean, taken: Box[]) {
  ctx.font = strong ? `600 14px ${FONT}` : `12px ${FONT}`;
  const width = ctx.measureText(text).width;
  const half = strong ? 8 : 7;
  const boxAt = (left: number, middle: number): Box => [left, middle - half, left + width, middle + half];
  const { clientWidth, clientHeight } = ctx.canvas;
  const inside = [
    boxAt(x + 9, y),
    boxAt(x - 9 - width, y),
    boxAt(x - width / 2, y + 15),
    boxAt(x - width / 2, y - 15),
  ].filter((b) => b[0] >= 0 && b[1] >= 0 && b[2] <= clientWidth && b[3] <= clientHeight);
  const box = inside.find((b) => !taken.some((t) => overlaps(b, t))) ?? (strong ? inside[0] : undefined);
  if (!box) return;
  taken.push(box);

  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.lineWidth = 3;
  ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(251, 250, 244, 0.9)";
  ctx.fillStyle = colors.ink;
  const middle = (box[1] + box[3]) / 2;
  ctx.strokeText(text, box[0], middle);
  ctx.fillText(text, box[0], middle);
}

function drawPicked(ctx: CanvasRenderingContext2D, projection: GeoProjection, visible: (at: LonLat) => boolean): Box[] {
  const points = picked
    .filter((place) => visible(place.at))
    .map((place) => ({ name: place.name, xy: projection(place.at)! }));
  const taken = points.map(({ xy: [x, y] }): Box => [x - 7, y - 7, x + 7, y + 7]);
  for (const { xy: [x, y] } of points) {
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, Math.PI * 2);
    ctx.fillStyle = colors.route;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#fff";
    ctx.stroke();
  }
  for (const { name, xy: [x, y] } of points) drawLabel(ctx, name, x, y, true, taken);
  return taken;
}

function facesViewer(at: LonLat): boolean {
  const [lambda, phi] = globe.rotate();
  return geoDistance(at, [-lambda, -phi]) < Math.PI / 2 - 0.02;
}

function drawGlobe() {
  const size = globeSize();
  globe.translate([size / 2, size / 2]).scale((size / 2 - 2) * zoom);
  const ctx = prepare(globeCanvas);
  drawWorld(ctx, globe);
  drawRoute(ctx, globe, 1);

  const shown = cities
    .filter((city) => facesViewer(city.at) && !picked.some((p) => p.name === city.name))
    .map((city) => ({ name: city.name, xy: globe(city.at)! }));
  for (const { xy: [x, y] } of shown) {
    ctx.beginPath();
    ctx.arc(x, y, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = colors.ink;
    ctx.fill();
  }
  const taken = drawPicked(ctx, globe, facesViewer);
  for (const { xy: [x, y] } of shown) taken.push([x - 3, y - 3, x + 3, y + 3]);
  for (const { name, xy: [x, y] } of shown) drawLabel(ctx, name, x, y, false, taken);
}

/** Redraws at most once per frame, however often it is called. */
function queued(draw: () => void): () => void {
  let waiting = false;
  return () => {
    if (waiting) return;
    waiting = true;
    requestAnimationFrame(() => {
      waiting = false;
      draw();
    });
  };
}
const queueGlobe = queued(drawGlobe);
const queueFlat = queued(drawFlat);

function drawFlat() {
  const { clientWidth: width, clientHeight: height } = flatCanvas;
  flat.fitExtent([[1, 1], [width - 1, height - 1]], { type: "Sphere" });
  const ctx = prepare(flatCanvas);
  drawWorld(ctx, flat);
  if (flatProgress > 0) {
    drawRoute(ctx, flat, flatProgress);
    drawPicked(ctx, flat, () => true);
  }
}

function updateControls() {
  showButton.disabled = picked.length < 2;
  clearButton.disabled = picked.length === 0;
  if (picked.length === 0) {
    status.textContent = "Click two places on the globe.";
  } else if (picked.length === 1) {
    status.textContent = `${picked[0].name} selected. Now click a second place.`;
  } else {
    const km = Math.round(distanceKm(picked[0].at, picked[1].at)).toLocaleString("en");
    status.textContent = `${picked[0].name} to ${picked[1].name}: ${km} km in a direct line.`;
  }
}

function setPicked(next: Place[]) {
  picked = next;
  cancelAnimationFrame(animation);
  const flatHadRoute = flatProgress > 0;
  flatProgress = 0;
  updateControls();
  queueGlobe();
  if (flatHadRoute) drawFlat();
}

function pickAt(x: number, y: number) {
  const center = globeSize() / 2;
  if (Math.hypot(x - center, y - center) > globe.scale()) return;

  let place: Place | undefined;
  let nearest = CITY_SNAP_PX;
  for (const city of cities) {
    if (!facesViewer(city.at)) continue;
    const [cx, cy] = globe(city.at)!;
    const distance = Math.hypot(cx - x, cy - y);
    if (distance <= nearest) {
      nearest = distance;
      place = city;
    }
  }
  if (!place) {
    const at = globe.invert!([x, y]) as LonLat;
    place = { name: formatLonLat(at), at };
  }

  // A click after a finished pair starts a new one.
  if (picked.length === 1) {
    if (distanceKm(picked[0].at, place.at) < 1) return;
    setPicked([picked[0], place]);
  } else {
    setPicked([place]);
  }
}

function turn(dx: number, dy: number) {
  const degreesPerPixel = 180 / Math.PI / globe.scale();
  const [lambda, phi] = globe.rotate();
  globe.rotate([
    lambda + dx * degreesPerPixel,
    Math.max(-90, Math.min(90, phi - dy * degreesPerPixel)),
  ]);
  queueGlobe();
}

/** Slides the flat map sideways. The world wraps around, so it never runs out. */
function slide(dx: number) {
  const [lambda] = flat.rotate();
  flat.rotate([lambda + (dx * 180) / Math.PI / (flat.scale() * FLAT_LONGITUDE_SCALE), 0]);
  queueFlat();
}

function onDrag(
  canvas: HTMLCanvasElement,
  move: (dx: number, dy: number) => void,
  click?: (x: number, y: number) => void,
) {
  let drag: { id: number; startX: number; startY: number; x: number; y: number; moved: boolean } | null = null;

  canvas.addEventListener("pointerdown", (event) => {
    if (drag || event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    const { offsetX: x, offsetY: y } = event;
    drag = { id: event.pointerId, startX: x, startY: y, x, y, moved: false };
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    const { offsetX: x, offsetY: y } = event;
    if (!drag.moved && Math.hypot(x - drag.startX, y - drag.startY) < CLICK_SLOP_PX) return;
    drag.moved = true;
    canvas.classList.add("dragging");
    move(x - drag.x, y - drag.y);
    drag.x = x;
    drag.y = y;
  });
  const end = (event: PointerEvent) => {
    if (!drag || drag.id !== event.pointerId) return;
    const { moved } = drag;
    drag = null;
    canvas.classList.remove("dragging");
    if (!moved && event.type === "pointerup") click?.(event.offsetX, event.offsetY);
  };
  canvas.addEventListener("pointerup", end);
  canvas.addEventListener("pointercancel", end);
}
onDrag(globeCanvas, turn, pickAt);
onDrag(flatCanvas, slide);

globeCanvas.addEventListener(
  "wheel",
  (event) => {
    event.preventDefault();
    zoom = Math.max(1, Math.min(MAX_ZOOM, zoom * Math.exp(-event.deltaY * 0.002)));
    queueGlobe();
  },
  { passive: false },
);

globeCanvas.addEventListener("keydown", (event) => {
  const step = 30;
  const moves: Record<string, [number, number]> = {
    ArrowLeft: [step, 0],
    ArrowRight: [-step, 0],
    ArrowUp: [0, step],
    ArrowDown: [0, -step],
  };
  const move = moves[event.key];
  if (!move) return;
  event.preventDefault();
  turn(...move);
});

flatCanvas.addEventListener("keydown", (event) => {
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  event.preventDefault();
  slide(event.key === "ArrowLeft" ? 30 : -30);
});

showButton.addEventListener("click", () => {
  cancelAnimationFrame(animation);
  // On a narrow screen the flat map is below the globe.
  flatCanvas.scrollIntoView({ block: "nearest" });
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    flatProgress = 1;
    drawFlat();
    return;
  }
  const start = performance.now();
  const step = (now: number) => {
    flatProgress = Math.max(0.001, Math.min(1, (now - start) / 1200));
    drawFlat();
    if (flatProgress < 1) animation = requestAnimationFrame(step);
  };
  animation = requestAnimationFrame(step);
});

clearButton.addEventListener("click", () => setPicked([]));

new ResizeObserver(() => {
  drawGlobe();
  drawFlat();
}).observe(document.querySelector("main")!);

updateControls();
