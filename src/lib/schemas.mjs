import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCHEMAS_DIR = path.resolve(__dirname, '../../schemas');

const ajv = new Ajv2020({ allErrors: true });

function loadSchema(filename) {
    return JSON.parse(fs.readFileSync(path.join(SCHEMAS_DIR, filename), 'utf8'));
}

export const validators = {
    manifest: ajv.compile(loadSchema('manifest.schema.json')),
    packageEntry: ajv.compile(loadSchema('package-entry.schema.json')),
    theme: ajv.compile(loadSchema('theme.schema.json')),
    snippet: ajv.compile(loadSchema('snippet-pack.schema.json')),
    stamp: ajv.compile(loadSchema('stamp-pack.schema.json')),
};

export function formatAjvErrors(errors = []) {
    return errors.map((e) => `${e.instancePath || '/'} ${e.message}`);
}
