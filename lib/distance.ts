export type Coordinate = {
  latitude: number;
  longitude: number;
  accuracy?: number | null;
  timestamp?: number;
};

const EARTH_RADIUS_METERS = 6_371_000;

const radians = (degrees: number) => (degrees * Math.PI) / 180;

export function distanceInMeters(from: Coordinate, to: Coordinate): number {
  const latitudeDelta = radians(to.latitude - from.latitude);
  const longitudeDelta = radians(to.longitude - from.longitude);
  const latitude1 = radians(from.latitude);
  const latitude2 = radians(to.latitude);
  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(latitude1) * Math.cos(latitude2) * Math.sin(longitudeDelta / 2) ** 2;

  return EARTH_RADIUS_METERS * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

/** Reject GPS noise and impossible jumps before previewing a run segment. */
export function isPlausibleSegment(previous: Coordinate, next: Coordinate): boolean {
  if ((next.accuracy ?? 0) > 50) return false;
  const seconds = Math.max(((next.timestamp ?? Date.now()) - (previous.timestamp ?? Date.now())) / 1000, 1);
  const speedMetersPerSecond = distanceInMeters(previous, next) / seconds;
  return speedMetersPerSecond <= 7.5;
}
