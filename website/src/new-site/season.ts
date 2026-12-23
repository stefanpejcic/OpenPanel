// The season of the offices on the /solutions/ pages. season.json is written by .github/workflows/season.yml, the weather is
// another one for each visit. On the dev server ?season=autumn&weather=storm shows any of them.
import { useEffect, useState } from "react";

import current from "./season.json";

export type Season = "holidays" | "winter" | "spring" | "summer" | "autumn" | "halloween";
export type Weather = "clear" | "bright" | "cloudy" | "rain" | "storm" | "leaves" | "petals" | "snow" | "snowed";

// how often each comes, out of 100. The first one is in the page before the script runs
const WEATHER: Record<Season, [Weather, number][]> = {
    holidays: [
        ["snowed", 35],
        ["snow", 50],
        ["clear", 15],
    ],
    winter: [
        ["snowed", 30],
        ["snow", 35],
        ["cloudy", 20],
        ["clear", 15],
    ],
    spring: [
        ["clear", 30],
        ["petals", 30],
        ["rain", 25],
        ["cloudy", 15],
    ],
    summer: [
        ["bright", 65],
        ["clear", 25],
        ["rain", 10],
    ],
    autumn: [
        ["leaves", 30],
        ["rain", 25],
        ["storm", 20],
        ["cloudy", 15],
        ["bright", 10],
    ],
    halloween: [
        ["leaves", 40],
        ["storm", 25],
        ["rain", 15],
        ["cloudy", 20],
    ],
};
const asked = (name: string) => (process.env.NODE_ENV === "production" ? null : new URLSearchParams(window.location.search).get(name));

export const useSeason = () => {
    const [season, setSeason] = useState(current.season as Season);
    useEffect(() => {
        const other = asked("season");
        if (other && other in WEATHER) setSeason(other as Season);
    }, []);
    return season;
};
export const useWeather = () => {
    const season = useSeason();
    const [weather, setWeather] = useState(WEATHER[season][0][0]);
    useEffect(() => {
        let left = Math.random() * 100;
        const [picked] = WEATHER[season].find(([, share]) => (left -= share) < 0) ?? WEATHER[season][0];
        setWeather((asked("weather") as Weather | null) ?? picked);
    }, [season]);
    return weather;
};
