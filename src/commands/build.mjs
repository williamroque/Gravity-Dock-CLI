import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import AdmZip from 'adm-zip';
import { detectProjectType, formatBytes } from '../lib/detectProject.mjs';
import { bundleAndPackPackage } from '../lib/packageBundler.mjs';

function hashBuffer(buf) {
    return crypto.createHash('sha256').update(buf).digest('hex');
}

export function buildTheme(cwd = process.cwd(), data) {
    const raw = fs.readFileSync(path.join(cwd, 'theme.json'));
    const id = data.id || path.basename(cwd);
    const outFile = path.join(cwd, `${id}.gdtheme`);
    fs.writeFileSync(outFile, raw);
    return { outFile, sha256: hashBuffer(raw), size: raw.length };
}

export function buildSnippets(cwd = process.cwd(), data) {
    const raw = fs.readFileSync(path.join(cwd, 'pack.json'));
    const id = data.pack?.id || path.basename(cwd);
    const outFile = path.join(cwd, `${id}.gdsnip`);
    fs.writeFileSync(outFile, raw);
    return { outFile, sha256: hashBuffer(raw), size: raw.length };
}

export function buildStamps(cwd = process.cwd(), manifest) {
    const manifestPath = path.join(cwd, 'manifest.json');
    const zip = new AdmZip();
    zip.addLocalFile(manifestPath);
    for (const stamp of manifest.stamps || []) {
        const svgPath = path.join(cwd, stamp.file);
        if (fs.existsSync(svgPath)) {
            const folder = path.posix.dirname(stamp.file.replace(/\\/g, '/'));
            zip.addLocalFile(svgPath, folder === '.' ? '' : folder);
        }
    }
    const buf = zip.toBuffer();
    const outFile = path.join(cwd, `${manifest.id}.gdstamps`);
    fs.writeFileSync(outFile, buf);
    return { outFile, sha256: hashBuffer(buf), size: buf.length };
}

export async function runBuild(_args = [], cwd = process.cwd()) {
    const detected = detectProjectType(cwd);
    if (!detected) {
        throw new Error('Could not detect project type in current directory (expected manifest.json, theme.json, or pack.json).');
    }

    let result;
    if (detected.type === 'package') {
        result = await bundleAndPackPackage(cwd);
    } else if (detected.type === 'theme') {
        result = buildTheme(cwd, detected.data);
    } else if (detected.type === 'snippets') {
        result = buildSnippets(cwd, detected.data);
    } else {
        result = buildStamps(cwd, detected.data);
    }

    console.log(`Built ${path.basename(result.outFile)} (${formatBytes(result.size)})`);
    console.log(`SHA-256: ${result.sha256}`);
    return result;
}
