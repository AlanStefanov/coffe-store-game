#!/usr/bin/env node
// Descarga modelos (glTF) o HDRIs de Poly Haven (CC0) a public/assets/.
// Uso:
//   node tools/assets/fetch-polyhaven.mjs model <id> [1k|2k]   -> public/assets/models/<id>/
//   node tools/assets/fetch-polyhaven.mjs texture <id> [1k|2k] -> public/assets/textures/<id>/
//   node tools/assets/fetch-polyhaven.mjs hdri  <id> [1k|2k]   -> public/assets/hdri/<id>_<res>.hdr
//   node tools/assets/fetch-polyhaven.mjs search <texto> [models|hdris|textures]
// Opcional: OUT_DIR=/otra/carpeta para no escribir en public/assets.
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

// Poly Haven responde 403 a user-agents de scripts (python-urllib, etc.).
const UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36";
const API = "https://api.polyhaven.com";
const OUT = process.env.OUT_DIR ?? "public/assets";

async function getJson(url) {
  const res = await fetch(url, { headers: { "user-agent": UA } });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
}

async function download(url, path) {
  const res = await fetch(url, { headers: { "user-agent": UA } });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, Buffer.from(await res.arrayBuffer()));
  return path;
}

async function fetchModel(id, res) {
  const files = await getJson(`${API}/files/${id}`);
  const gltf = files.gltf?.[res]?.gltf;
  if (!gltf) throw new Error(`"${id}" no tiene glTF ${res}. Resoluciones: ${Object.keys(files.gltf ?? {}).join(", ")}`);
  const dir = join(OUT, "models", id);
  // Las claves de "include" son las rutas relativas que espera el .gltf; las URLs reales
  // viven en otras carpetas del CDN, por eso se usa v.url y no la carpeta del .gltf.
  await download(gltf.url, join(dir, gltf.url.split("/").pop()));
  for (const [rel, v] of Object.entries(gltf.include ?? {})) await download(v.url, join(dir, rel));
  console.log(`OK modelo ${id} (${res}) -> ${dir}`);
}

async function fetchHdri(id, res) {
  const files = await getJson(`${API}/files/${id}`);
  const hdr = files.hdri?.[res]?.hdr;
  if (!hdr) throw new Error(`"${id}" no tiene HDRI ${res}`);
  const path = await download(hdr.url, join(OUT, "hdri", `${id}_${res}.hdr`));
  console.log(`OK hdri ${id} (${res}) -> ${path}`);
}

async function fetchTexture(id, res) {
  const maps = await getJson(`${API}/files/${id}`);
  const dir = join(OUT, "textures", id);
  const wanted = [
    ["Diffuse", "diff"],
    ["nor_gl", "nor_gl"],
    ["Rough", "rough"],
  ];
  for (const [mapName, suffix] of wanted) {
    const file = maps[mapName]?.[res]?.jpg;
    if (!file) throw new Error(`"${id}" no tiene ${mapName} JPG ${res}`);
    await download(file.url, join(dir, `${id}_${suffix}_${res}.jpg`));
  }
  console.log(`OK textura ${id} (${res}, Diffuse + Normal GL + Roughness) -> ${dir}`);
}

async function search(text, type) {
  const assets = await getJson(`${API}/assets?t=${type}`);
  const q = text.toLowerCase();
  const hits = Object.entries(assets).filter(([id, a]) =>
    [id, ...(a.tags ?? []), ...(a.categories ?? [])].join(" ").toLowerCase().includes(q),
  );
  for (const [id, a] of hits.slice(0, 40)) console.log(`${id}  |  ${(a.tags ?? []).slice(0, 8).join(", ")}`);
  console.log(`${hits.length} resultados (${type}). Ver: https://polyhaven.com/a/<id>`);
}

const [cmd, arg, opt] = process.argv.slice(2);
try {
  if (cmd === "model" && arg) await fetchModel(arg, opt ?? "1k");
  else if (cmd === "texture" && arg) await fetchTexture(arg, opt ?? "1k");
  else if (cmd === "hdri" && arg) await fetchHdri(arg, opt ?? "1k");
  else if (cmd === "search" && arg) await search(arg, opt ?? "models");
  else {
    console.log("Uso: fetch-polyhaven.mjs model|texture|hdri <id> [1k|2k]  ·  fetch-polyhaven.mjs search <texto> [models|hdris|textures]");
    process.exit(1);
  }
} catch (err) {
  console.error("Error:", err.message);
  process.exit(1);
}
