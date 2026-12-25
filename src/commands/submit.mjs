import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { runBuild } from './build.mjs';
import { validateProject } from './validate.mjs';
import { extractPackageNodes } from '../lib/extractNodes.mjs';

const COMMUNITY_REPO = 'https://github.com/williamroque/Gravity-Dock-Community';

function normalizeRepoUrl(rawUrl) {
    const trimmed = rawUrl.trim().replace(/\.git$/, '');
    if (trimmed.startsWith('git@github.com:')) {
        return 'https://github.com/' + trimmed.slice('git@github.com:'.length);
    }
    return trimmed;
}

export async function runSubmit(_args = [], cwd = process.cwd()) {
    const buildRes = await runBuild([], cwd);
    const valRes = validateProject(cwd);

    for (const w of valRes.warnings) console.warn(`WARN  ${w}`);
    for (const e of valRes.errors) console.error(`ERROR ${e}`);

    if (valRes.errors.length > 0) {
        throw new Error(`Submission aborted: ${valRes.errors.length} validation error(s).`);
    }

    if (valRes.type === 'package') {
        const status = execSync('git status --porcelain', { cwd, encoding: 'utf8' }).trim();
        if (status) {
            throw new Error('Git working tree is not clean. Commit and push your changes before running gravity submit.');
        }

        const commit = execSync('git rev-parse HEAD', { cwd, encoding: 'utf8' }).trim();
        const rawRemote = execSync('git remote get-url origin', { cwd, encoding: 'utf8' }).trim();
        const repo = normalizeRepoUrl(rawRemote);
        const manifest = valRes.data;
        const ref = `v${manifest.version}`;

        const entry = {
            id: manifest.id,
            name: manifest.name,
            description: manifest.description || '',
            repo,
            ref,
            commit,
            version: manifest.version,
            author: manifest.author || '',
            license: manifest.license || 'MIT',
            official: false,
            minAppVersion: manifest.minAppVersion || '1.1.0',
            permissions: Array.isArray(manifest.permissions) ? manifest.permissions : [],
            nodes: extractPackageNodes(cwd),
        };

        const registryFile = path.join(cwd, `${manifest.id}.registry.json`);
        fs.writeFileSync(registryFile, JSON.stringify(entry, null, 2) + '\n');

        const params = new URLSearchParams({
            template: 'submit-package.yml',
            title: `[Package]: ${manifest.name} v${manifest.version}`,
            id: manifest.id,
            repo,
            ref,
            commit,
            license: entry.license,
            permissions: entry.permissions.join('\n'),
        });

        console.log(`\nGenerated registry entry: ${registryFile}`);
        console.log(`Artifact SHA-256: ${buildRes.sha256}`);
        console.log(`\nOpen submission:\n${COMMUNITY_REPO}/issues/new?${params.toString()}`);
        return;
    }

    const templateMap = {
        theme: 'submit-theme.yml',
        snippets: 'submit-snippet-pack.yml',
        stamps: 'submit-stamp-pack.yml',
    };
    const id = valRes.type === 'snippets'
        ? (valRes.data.pack?.id || path.basename(cwd))
        : valRes.data.id;
    const label = valRes.type === 'snippets' ? 'Snippets' : (valRes.type === 'theme' ? 'Theme' : 'Stamps');

    const params = new URLSearchParams({
        template: templateMap[valRes.type],
        title: `[${label}]: ${id}`,
        id,
    });

    console.log(`\nArtifact ready: ${buildRes.outFile}`);
    console.log(`Artifact SHA-256: ${buildRes.sha256}`);
    console.log(`\nDrag and drop the artifact into:\n${COMMUNITY_REPO}/issues/new?${params.toString()}`);
}
