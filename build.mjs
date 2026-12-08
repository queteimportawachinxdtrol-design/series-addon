import { mkdir, writeFile } from "node:fs/promises";

const KEY = process.env.TMDB_KEY;
if (!KEY) throw new Error("Falta el secreto TMDB_KEY");

async function tmdb(path, params = {}) {
  const url = new URL("https://api.themoviedb.org/3" + path);
  url.search = new URLSearchParams({ ...params, api_key: KEY });
  const res = await fetch(url);
  if (!res.ok) throw new Error(`TMDB ${res.status} en ${path}`);
  return res.json();
}

const img = (p, size) => (p ? `https://image.tmdb.org/t/p/${size}${p}` : undefined);
const save = (file, data) => writeFile(file, JSON.stringify(data));

async function toMetas(shows) {
  return Promise.all(
    shows.slice(0, 20).map(async (show) => {
      const ids = await tmdb(`/tv/${show.id}/external_ids`);
      return {
        id: ids.imdb_id || `tmdb:${show.id}`,
        type: "series",
        name: show.name,
        poster: img(show.poster_path, "w500"),
        background: img(show.backdrop_path, "w1280"),
        description: show.overview,
        releaseInfo: show.first_air_date?.slice(0, 4),
      };
    })
  );
}

const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
const popular = await tmdb("/trending/tv/week", { language: "es-MX" });
const anticipated = await tmdb("/discover/tv", {
  language: "es-MX",
  "first_air_date.gte": tomorrow,
  sort_by: "popularity.desc",
});

await mkdir("public/catalog/series", { recursive: true });
await save("public/manifest.json", {
  id: "com.eliass77l.series.tmdb",
  version: "1.0.0",
  name: "Series de la semana",
  description: "Populares y esperadas, con datos de TMDB",
  resources: ["catalog"],
  types: ["series"],
  catalogs: [
    { type: "series", id: "popular", name: "Popular this week" },
    { type: "series", id: "anticipated", name: "Anticipated" },
  ],
});
await save("public/catalog/series/popular.json", { metas: await toMetas(popular.results) });
await save("public/catalog/series/anticipated.json", { metas: await toMetas(anticipated.results) });
