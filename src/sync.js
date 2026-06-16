import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const TEMPLATES_DIR = join(__dirname, "..", "templates");

const GRAPH_VERSION = "v21.0";
const { WABA_ID, WHATSAPP_TOKEN } = process.env;

function loadTemplates() {
  return readdirSync(TEMPLATES_DIR)
    .filter((file) => file.endsWith(".json"))
    .map((file) => JSON.parse(readFileSync(join(TEMPLATES_DIR, file), "utf8")));
}

async function syncTemplate(template, endpoint) {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${WHATSAPP_TOKEN}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(template)
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(
      `${res.status} ${res.statusText}: ${JSON.stringify(data)}`
    );
  }

  return data;
}

async function main() {
  const templates = loadTemplates();

  if (templates.length === 0) {
    console.error("Nenhum template encontrado em templates/.");
    process.exit(1);
  }

  const dryRun = !WABA_ID || !WHATSAPP_TOKEN;

  if (dryRun) {
    console.log(
      "Modo dry-run: WABA_ID ou WHATSAPP_TOKEN ausente. Nada será enviado.\n"
    );
    for (const template of templates) {
      console.log(
        `[dry-run] POST https://graph.facebook.com/${GRAPH_VERSION}/<WABA_ID>/message_templates`
      );
      console.log(JSON.stringify(template, null, 2));
      console.log("");
    }
    console.log(`${templates.length} template(s) seriam enviados.`);
    return;
  }

  const endpoint = `https://graph.facebook.com/${GRAPH_VERSION}/${WABA_ID}/message_templates`;

  let ok = 0;
  let failed = 0;

  for (const template of templates) {
    try {
      const result = await syncTemplate(template, endpoint);
      console.log(
        `OK ${template.name} (${template.language}): ${JSON.stringify(result)}`
      );
      ok += 1;
    } catch (err) {
      console.error(`ERRO ${template.name} (${template.language}): ${err.message}`);
      failed += 1;
    }
  }

  console.log(`\nSincronização concluída: ${ok} ok, ${failed} com erro.`);
  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
