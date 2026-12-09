import { mkdir, readFile, writeFile } from "node:fs/promises";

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

// Lista guardada a mano desde Serializd: solo cambia si actualizás serializd.json
async function fromList(file) {
  const ids = JSON.parse(await readFile(file, "utf8"));
  const shows = [];
  for (let i = 0; i < ids.length; i += 20) {
    const batch = ids.slice(i, i + 20).map((id) =>
      tmdb(`/tv/${id}`, { language: "es-MX", append_to_response: "external_ids" }).catch(() => null)
    );
    shows.push(...(await Promise.all(batch)));
  }
  return shows.filter(Boolean).map((show) => ({
    id: show.external_ids?.imdb_id || `tmdb:${show.id}`,
    type: "series",
    name: show.name,
    // Better Posters usa el ID de IMDb; sin ese ID, queda el póster de TMDB
    poster: show.external_ids?.imdb_id
      ? `https://btttr.cc/poster/series/${show.external_ids.imdb_id}/auto~gr.png?lang=es-MX`
      : img(show.poster_path, "w500"),
    background: img(show.backdrop_path, "w1280"),
    description: show.overview,
    releaseInfo: show.first_air_date?.slice(0, 4),
  }));
}

await mkdir("public/catalog/series", { recursive: true });
await save("public/manifest.json", {
  id: "com.eliass77l.series.tmdb",
  version: "1.6.0",
  name: "Serializd",
  description: "Listas de Serializd",
  resources: ["catalog"],
  types: ["series"],
  catalogs: [
    { type: "series", id: "serializd", name: "Popular en Serializd" },
    { type: "series", id: "top", name: "Mejor puntuadas en Serializd" },
  ],
});
await save("public/catalog/series/serializd.json", { metas: await fromList("serializd.json") });
await save("public/catalog/series/top.json", { metas: await fromList("top.json") });
