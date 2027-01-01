// The weather of both apps: one look for each season. The server says which one it is now.
export type Season = "snow" | "summer" | "monsoon" | "autumn";
const SEASONS: Season[] = ["snow", "summer", "monsoon", "autumn"];

// `weather` is missing on a server from before January 2027. It only knew snow.
export const seasonOf = (answer?: { snow?: boolean; weather?: string | null } | null): Season | null =>
  SEASONS.find((one) => one === answer?.weather) ?? (answer?.weather === undefined && answer?.snow === true ? "snow" : null);
