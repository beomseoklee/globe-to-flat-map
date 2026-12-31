import type { LonLat } from "./route";

export interface City {
  name: string;
  at: LonLat;
}

/** Reference cities drawn on the globe. A click close to one selects it exactly. */
export const cities: City[] = [
  { name: "London", at: [-0.128, 51.507] },
  { name: "Vancouver", at: [-123.121, 49.283] },
  { name: "Seattle", at: [-122.332, 47.606] },
  { name: "San Francisco", at: [-122.419, 37.775] },
  { name: "New York", at: [-74.006, 40.713] },
  { name: "Los Angeles", at: [-118.244, 34.052] },
  { name: "Mexico City", at: [-99.133, 19.433] },
  { name: "Bogotá", at: [-74.072, 4.711] },
  { name: "São Paulo", at: [-46.633, -23.55] },
  { name: "Buenos Aires", at: [-58.382, -34.604] },
  { name: "Reykjavík", at: [-21.943, 64.147] },
  { name: "Madrid", at: [-3.704, 40.417] },
  { name: "Barcelona", at: [2.173, 41.385] },
  { name: "Paris", at: [2.352, 48.857] },
  { name: "Berlin", at: [13.405, 52.52] },
  { name: "Istanbul", at: [28.978, 41.008] },
  { name: "Moscow", at: [37.617, 55.756] },
  { name: "Cairo", at: [31.236, 30.044] },
  { name: "Lagos", at: [3.379, 6.524] },
  { name: "Nairobi", at: [36.822, -1.292] },
  { name: "Cape Town", at: [18.424, -33.925] },
  { name: "Dubai", at: [55.271, 25.205] },
  { name: "Delhi", at: [77.209, 28.614] },
  { name: "Singapore", at: [103.82, 1.352] },
  { name: "Beijing", at: [116.407, 39.904] },
  { name: "Seoul", at: [126.978, 37.566] },
  { name: "Tokyo", at: [139.692, 35.69] },
  { name: "Sydney", at: [151.209, -33.869] },
  { name: "Auckland", at: [174.763, -36.848] },
  { name: "Honolulu", at: [-157.858, 21.307] },
];
