import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TEMPLATES_DIR = path.resolve(__dirname, '../templates');
const VALID_TYPES = new Set(['package', 'theme', 'snippets', 'stamps']);

function parseFlags(args) {
    const flags = {};
    const positional = [];
    for (let i = 0; i < args.length; i += 1) {
        const token = args[i];
        if (token.startsWith('--')) {
            const key = token.slice(2);
            const next = args[i + 1];
            if (next && !next.startsWith('--')) {
                flags[key] = next;
                i += 1;
            } else {
                flags[key] = true;
            }
        } else {
            positional.push(token);
        }
    }
    return { flags, positional };
}

function copyTemplateDir(srcDir, destDir, vars) {
    fs.mkdirSync(destDir, { recursive: true });
    for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
        const srcPath = path.join(srcDir, entry.name);
        const destPath = path.join(destDir, entry.name);
        if (entry.isDirectory()) {
            copyTemplateDir(srcPath, destPath, vars);
        } else {
            let content = fs.readFileSync(srcPath, 'utf8');
            for (const [k, v] of Object.entries(vars)) {
                content = content.replaceAll(`__${k}__`, v);
            }
            fs.writeFileSync(destPath, content);
        }
    }
}

export async function runCreate(args = []) {
    const { flags, positional } = parseFlags(args);
    let type = flags.type || positional[0];
    let id = flags.id;
    let name = flags.name;
    let author = flags.author;
    let dir = flags.dir;

    const rl = (!type || !id || !name || !author)
        ? readline.createInterface({ input, output })
        : null;

    try {
        if (!type) {
            const answer = await rl.question('Project type (package | theme | snippets | stamps) [package]: ');
            type = (answer.trim() || 'package').toLowerCase();
        }
        if (!VALID_TYPES.has(type)) {
            throw new Error(`Invalid type '${type}'. Expected one of: package, theme, snippets, stamps.`);
        }

        const defaultId = type === 'package' ? 'com.example.my-package' : `my-${type === 'theme' ? 'theme' : type}`;
        if (!id) {
            const answer = await rl.question(`Extension ID [${defaultId}]: `);
            id = answer.trim() || defaultId;
        }
        if (!name) {
            const defaultName = id.split(/[._-]/).pop().replace(/^\w/, (c) => c.toUpperCase());
            const answer = await rl.question(`Display name [${defaultName}]: `);
            name = answer.trim() || defaultName;
        }
        if (!author) {
            const answer = await rl.question('Author name [Your Name]: ');
            author = answer.trim() || 'Your Name';
        }
        if (!dir) {
            dir = path.resolve(process.cwd(), id.split('.').pop());
        } else {
            dir = path.resolve(process.cwd(), dir);
        }
    } finally {
        rl?.close();
    }

    if (fs.existsSync(dir) && fs.readdirSync(dir).length > 0) {
        throw new Error(`Target directory is not empty: ${dir}`);
    }

    const templateDir = path.join(TEMPLATES_DIR, type);
    copyTemplateDir(templateDir, dir, {
        ID: id,
        NAME: name,
        AUTHOR: author,
        SLUG: id.toLowerCase().replace(/[^a-z0-9-]+/g, '-'),
    });

    console.log(`Created ${type} project '${name}' (${id}) at ${dir}`);
    console.log('\nNext steps:');
    console.log(`  cd ${path.relative(process.cwd(), dir) || '.'}`);
    if (type === 'package') {
        console.log('  npm install');
        console.log('  npm run dev');
    } else {
        console.log('  npx @gravitydock/cli validate');
        console.log('  npx @gravitydock/cli build');
    }
}
