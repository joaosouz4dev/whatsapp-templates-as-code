import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, basename } from "node:path";
import Ajv from "ajv";

const __dirname = dirname(fileURLToPath(import.meta.url));
const TEMPLATES_DIR = join(__dirname, "..", "templates");

// Convencao de nomes: time_jornada_idioma_vN
const NAME_PATTERN = /^[a-z0-9]+_[a-z0-9_]+_[a-z]{2,5}_v\d+$/;
const ALLOWED_CATEGORIES = ["UTILITY", "MARKETING", "AUTHENTICATION"];

const templateSchema = {
  type: "object",
  required: ["name", "language", "category", "components"],
  additionalProperties: true,
  properties: {
    name: { type: "string", minLength: 1 },
    language: { type: "string", minLength: 2 },
    category: { type: "string", enum: ALLOWED_CATEGORIES },
    components: {
      type: "array",
      minItems: 1,
      items: {
        type: "object",
        required: ["type"],
        properties: {
          type: {
            type: "string",
            enum: ["HEADER", "BODY", "FOOTER", "BUTTONS"]
          }
        }
      }
    }
  }
};

const ajv = new Ajv({ allErrors: true });
const validateSchema = ajv.compile(templateSchema);

function loadTemplateFiles() {
  return readdirSync(TEMPLATES_DIR)
    .filter((file) => file.endsWith(".json"))
    .map((file) => join(TEMPLATES_DIR, file));
}

function validateFile(filePath) {
  const errors = [];
  const fileName = basename(filePath);
  const expectedName = basename(filePath, ".json");

  let template;
  try {
    template = JSON.parse(readFileSync(filePath, "utf8"));
  } catch (err) {
    return [`${fileName}: JSON inválido (${err.message})`];
  }

  // Schema e campos obrigatorios
  if (!validateSchema(template)) {
    for (const e of validateSchema.errors) {
      errors.push(`${fileName}: ${e.instancePath || "/"} ${e.message}`);
    }
  }

  // Convencao de nomes
  if (typeof template.name === "string" && !NAME_PATTERN.test(template.name)) {
    errors.push(
      `${fileName}: nome "${template.name}" não segue a convenção time_jornada_idioma_vN`
    );
  }

  // Nome do arquivo deve bater com o campo name
  if (template.name && template.name !== expectedName) {
    errors.push(
      `${fileName}: campo name ("${template.name}") difere do nome do arquivo ("${expectedName}")`
    );
  }

  return errors;
}

function main() {
  const files = loadTemplateFiles();

  if (files.length === 0) {
    console.error("Nenhum template encontrado em templates/.");
    process.exit(1);
  }

  const allErrors = [];
  for (const file of files) {
    allErrors.push(...validateFile(file));
  }

  if (allErrors.length > 0) {
    console.error("Erros de validação:\n");
    for (const err of allErrors) {
      console.error(`  - ${err}`);
    }
    console.error(`\n${allErrors.length} erro(s) em ${files.length} template(s).`);
    process.exit(1);
  }

  console.log(`OK: ${files.length} template(s) válido(s).`);
}

main();
