import type { TrackerApi } from "../core/api";

declare global {
  interface Window {
    tracker: TrackerApi;
  }
}
