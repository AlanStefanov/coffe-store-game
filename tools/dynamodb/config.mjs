import path from "node:path";
import { fileURLToPath } from "node:url";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";
import { fromIni } from "@aws-sdk/credential-providers";

const DEFAULT_PROFILE = "cafe-dash-dev";
const DEFAULT_REGION = "us-east-1";
const DEFAULT_TABLE = "cafe-dash-ranking";
const DEFAULT_LOCAL_ENDPOINT = "http://localhost:8000";

/** Parseo estricto de opciones numéricas por env (evita NaN, "1e3", hex, etc.). */
export function parseIntegerOption(raw, label, { defaultValue, min, max }) {
  if (raw === undefined || raw === null || String(raw).trim() === "") return { value: defaultValue };
  const text = String(raw).trim();
  if (!/^\d+$/.test(text)) {
    return { error: `${label} inválido: usar un entero entre ${min} y ${max} (recibido: "${text}").` };
  }
  const value = Number(text);
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    return { error: `${label} inválido: usar un entero entre ${min} y ${max} (recibido: "${text}").` };
  }
  return { value };
}

export function parseLimit(raw) {
  return parseIntegerOption(raw, "LIMIT", { defaultValue: 10, min: 1, max: 100 });
}

export function readConfig(env = process.env) {
  const mode = String(env.RANKING_MODE ?? "aws").trim().toLowerCase();
  const table = String(env.RANKING_TABLE ?? DEFAULT_TABLE).trim();
  const region = String(env.AWS_REGION ?? env.AWS_DEFAULT_REGION ?? DEFAULT_REGION).trim();
  const profile = String(env.AWS_PROFILE ?? DEFAULT_PROFILE).trim();
  const configuredEndpoint = String(env.DYNAMODB_ENDPOINT ?? "").trim();
  const endpoint = configuredEndpoint || (mode === "local" ? DEFAULT_LOCAL_ENDPOINT : "");
  return {
    mode,
    table,
    region,
    profile,
    endpoint,
    configuredEndpoint: Boolean(configuredEndpoint),
  };
}

function isValidEndpoint(endpoint) {
  try {
    const url = new URL(endpoint);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function assertConfig(config) {
  if (!["aws", "local"].includes(config.mode)) {
    throw new Error(`RANKING_MODE inválido: "${config.mode}". Usá aws o local.`);
  }
  if (!/^[a-zA-Z0-9_.-]{3,255}$/.test(config.table)) {
    throw new Error("RANKING_TABLE inválido: usar entre 3 y 255 letras, números, punto, guion o guion bajo.");
  }
  if (!config.region) throw new Error("AWS_REGION/AWS_DEFAULT_REGION inválido: la región no puede estar vacía.");
  if (config.mode === "aws" && !config.profile) {
    throw new Error("AWS_PROFILE inválido: el perfil no puede estar vacío en modo aws.");
  }
  if (config.endpoint && !isValidEndpoint(config.endpoint)) {
    throw new Error("DYNAMODB_ENDPOINT inválido: usar una URL http:// o https://.");
  }
}

/** Endpoint seguro para logs: sin userinfo ni query/fragment (pueden contener tokens). */
export function safeEndpoint(endpoint = "") {
  try {
    const url = new URL(endpoint);
    return `${url.protocol}//${url.host}${url.pathname.replace(/\/$/, "")}`;
  } catch {
    return "(endpoint inválido)";
  }
}

export function makeClient(config) {
  assertConfig(config);
  const base = { region: config.region };
  if (config.mode === "local") {
    // Credenciales dummy: DynamoDB Local no valida identidad; NO son secretos.
    base.endpoint = config.endpoint;
    base.credentials = { accessKeyId: "local", secretAccessKey: "local" };
  } else {
    base.credentials = fromIni({ profile: config.profile });
    if (config.endpoint) base.endpoint = config.endpoint;
  }
  return DynamoDBDocumentClient.from(new DynamoDBClient(base), {
    marshallOptions: { removeUndefinedValues: true },
  });
}

function context(config) {
  const target = `tabla=${config.table} modo=${config.mode} region=${config.region}`;
  return config.mode === "local"
    ? `${target} endpoint=${safeEndpoint(config.endpoint)}`
    : `${target} profile=${config.profile}${config.endpoint ? ` endpoint=${safeEndpoint(config.endpoint)}` : ""}`;
}

export function logConfig(config) {
  console.log(`[ranking-ddb] ${context(config)}`);
  if (config.mode === "aws" && config.configuredEndpoint) {
    console.log("[ranking-ddb] aviso: DYNAMODB_ENDPOINT definido en modo aws (se usará tal cual).");
  }
}

/** Reduce texto de error a información no sensible, por si el SDK incluye datos de request. */
export function redact(text) {
  return String(text ?? "")
    .replace(/\b(AKIA|ASIA)[0-9A-Z]{16}\b/g, "***")
    .replace(
      /(secret[_-]?access[_-]?key|password|token|authorization|api[_-]?key)(\s*[=:]\s*)(["']?)[^\s"',;]+/gi,
      "$1$2***",
    )
    .replace(/(https?:\/\/)[^/\s@]+@/gi, "$1***@")
    .trim();
}

/** Los errores de red del SDK vienen anidados en `cause`/`errors` (fetch → AggregateError). */
function* errorChain(err, seen = new Set()) {
  if (!err || typeof err !== "object" || seen.has(err)) return;
  seen.add(err);
  yield err;
  if (err.cause) yield* errorChain(err.cause, seen);
  if (Array.isArray(err.errors)) {
    for (const nested of err.errors) yield* errorChain(nested, seen);
  }
}

/** Errores de DynamoDB explicados en español, sin stacks ni contenido de ~/.aws. */
export function formatError(err, config, operation = "operación") {
  const chain = [...errorChain(err)];
  const name = String(err?.name || "Error");
  const names = chain.map((item) => String(item?.name || ""));
  const codes = chain.map((item) => String(item?.code || ""));
  const lower = chain.map((item) => String(item?.message || "")).join(" ").toLowerCase();
  const where = context(config);
  const createHint = "`node tools/dynamodb/create-table.mjs` con el mismo RANKING_MODE y RANKING_TABLE.";

  // Guardas de entrada propias: el mensaje ya es claro y no necesita hint genérico.
  if (name === "Error" && /inválido|OUTPUT|Usá /.test(String(err?.message || ""))) {
    return `[ranking-ddb] error en ${operation} (${where}): ${redact(err?.message)}`;
  }

  if (name === "ResourceNotFoundException" || names.includes("ResourceNotFoundException")) {
    return `[ranking-ddb] error en ${operation}: no se encontró la tabla "${config.table}" (${where}). Creala con ${createHint}`;
  }
  if (
    names.some((n) => n === "CredentialsProviderError" || n === "NoCredentialsError" || n.startsWith("ExpiredToken")) ||
    lower.includes("could not load credentials") ||
    lower.includes("failed to load credentials")
  ) {
    return `[ranking-ddb] error en ${operation}: no se pudieron resolver credenciales AWS. Revisá AWS_PROFILE=${config.profile} y ~/.aws (${where}).`;
  }
  if (
    names.some((n) => ["AccessDeniedException", "AccessDenied", "UnrecognizedClientException", "InvalidSignatureException", "ForbiddenException"].includes(n)) ||
    lower.includes("access denied") ||
    lower.includes("not authorized")
  ) {
    return `[ranking-ddb] error en ${operation}: permisos insuficientes. La identidad necesita acceso a DynamoDB sobre "${config.table}" (${where}).`;
  }
  if (names.includes("ValidationException") && (lower.includes("index") || lower.includes("gsi1") || lower.includes("global secondary"))) {
    return `[ranking-ddb] error en ${operation}: no se encontró GSI1 (gsi1pk/gsi1sk) en "${config.table}". Verificá la tabla con ${createHint}`;
  }
  const networkCodes = ["ECONNREFUSED", "ENOTFOUND", "EAI_AGAIN", "ETIMEDOUT", "ECONNRESET"];
  if (
    names.some((n) => ["TimeoutError", "RequestTimeout", "TimeoutErrorException"].includes(n)) ||
    codes.some((c) => networkCodes.includes(c)) ||
    ["econnrefused", "enotfound", "eai_again", "etimedout", "econnreset", "fetch failed", "network", "socket", "timeout"].some((token) => lower.includes(token))
  ) {
    const hint = config.mode === "local"
      ? "Levantá DynamoDB Local con `docker compose -f docker-compose.tools.yml --profile local-db up -d` y revisá DYNAMODB_ENDPOINT."
      : "Revisá conectividad de red, región y endpoint configurado.";
    return `[ranking-ddb] error en ${operation}: no se pudo conectar con DynamoDB (${where}). ${hint}`;
  }
  const detail = redact(err?.message) || (names.find((n) => n && n !== "Error") ?? "error inesperado");
  return `[ranking-ddb] error en ${operation} (${where}): ${name}: ${detail.replace(/\.$/, "")}. Revisá configuración y permisos.`;
}

/** Permite importar los scripts desde tests sin ejecutar main(). */
export function isMain(metaUrl, argv = process.argv) {
  if (!argv[1]) return false;
  return path.resolve(argv[1]) === fileURLToPath(metaUrl);
}
