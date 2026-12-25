import fs from 'node:fs';
import path from 'node:path';

export function detectProjectType(cwd = process.cwd()) {
    const manifestPath = path.join(cwd, 'manifest.json');
    if (fs.existsSync(manifestPath)) {
        const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
        if (typeof manifest.main === 'string') {
            return { type: 'package', file: manifestPath, data: manifest };
        }
        if (Array.isArray(manifest.stamps)) {
            return { type: 'stamps', file: manifestPath, data: manifest };
        }
    }

    const themePath = path.join(cwd, 'theme.json');
    if (fs.existsSync(themePath)) {
        const theme = JSON.parse(fs.readFileSync(themePath, 'utf8'));
        return { type: 'theme', file: themePath, data: theme };
    }

    const packPath = path.join(cwd, 'pack.json');
    if (fs.existsSync(packPath)) {
        const pack = JSON.parse(fs.readFileSync(packPath, 'utf8'));
        return { type: 'snippets', file: packPath, data: pack };
    }

    return null;
}

export function formatBytes(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
