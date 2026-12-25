#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../package.json'), 'utf8'));

function printHelp() {
    console.log([
        `Gravity Dock CLI (gravity) v${pkg.version}`,
        '',
        'Usage:',
        '  gravity <command> [options]',
        '',
        'Commands:',
        '  create [type]       Scaffold a new package, theme, snippets, or stamps project',
        '  dev                 Watch, rebuild, and sync directly into Gravity Dock userData/',
        '  build               Build a deterministic .gdpkg, .gdtheme, .gdsnip, or .gdstamps artifact',
        '  validate [--strict] Validate schemas, SVGs, Space Theme tokens, and package permissions',
        '  submit              Validate, hash, and generate a pre-filled community submission link',
        '',
        'Options:',
        '  -h, --help          Show this help message',
        '  -v, --version       Show CLI version',
    ].join('\n'));
}

async function main() {
    const argv = process.argv.slice(2);
    const invokedAs = path.basename(process.argv[1] || '');
    const isCreateAlias = invokedAs.startsWith('create-gravitydock');

    if (argv.includes('--help') || argv.includes('-h')) {
        printHelp();
        return;
    }
    if (argv.includes('--version') || argv.includes('-v')) {
        console.log(pkg.version);
        return;
    }

    const command = isCreateAlias ? 'create' : (argv[0] || '');
    const rest = isCreateAlias ? argv : argv.slice(1);

    switch (command) {
        case 'create': {
            const { runCreate } = await import('../src/commands/create.mjs');
            await runCreate(rest);
            break;
        }
        case 'dev': {
            const { runDev } = await import('../src/commands/dev.mjs');
            await runDev(rest);
            break;
        }
        case 'build': {
            const { runBuild } = await import('../src/commands/build.mjs');
            await runBuild(rest);
            break;
        }
        case 'validate': {
            const { runValidate } = await import('../src/commands/validate.mjs');
            await runValidate(rest);
            break;
        }
        case 'submit': {
            const { runSubmit } = await import('../src/commands/submit.mjs');
            await runSubmit(rest);
            break;
        }
        case '':
            printHelp();
            break;
        default:
            console.error(`Unknown command: ${command}\n`);
            printHelp();
            process.exit(1);
    }
}

main().catch((err) => {
    console.error(err?.message || String(err));
    process.exit(1);
});
