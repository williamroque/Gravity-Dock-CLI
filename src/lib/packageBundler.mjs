import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import AdmZip from 'adm-zip';
import * as esbuild from 'esbuild';

function findEntry(cwd, candidates) {
    for (const rel of candidates) {
        const full = path.join(cwd, rel);
        if (fs.existsSync(full)) return rel;
    }
    return null;
}

export function resolvePackageBuildOptions(cwd = process.cwd()) {
    const manifestPath = path.join(cwd, 'manifest.json');
    const pkgPath = path.join(cwd, 'package.json');
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    const pkg = fs.existsSync(pkgPath) ? JSON.parse(fs.readFileSync(pkgPath, 'utf8')) : {};
    const gdConfig = pkg.gravitydock || {};

    const mainEntry = findEntry(cwd, ['src/index.ts', 'src/index.tsx', 'src/index.js', 'src/index.mjs']);
    if (!mainEntry) {
        throw new Error('Could not find package entrypoint (expected src/index.ts or src/index.js)');
    }

    const mainOptions = {
        entryPoints: [path.join(cwd, mainEntry)],
        bundle: true,
        outfile: path.join(cwd, manifest.main || 'dist/index.js'),
        platform: 'browser',
        format: 'iife',
        globalName: '__GravityDock_Package',
        ...(gdConfig.esbuild || {}),
    };

    let uiOptions = null;
    if (manifest.ui) {
        const uiEntry = findEntry(cwd, ['src/ui.ts', 'src/ui.tsx', 'src/ui.js', 'src/ui.mjs']);
        if (uiEntry) {
            const extraUi = gdConfig.uiEsbuild || {};
            const baseExternal = ['react', 'react-dom'];
            const mergedExternal = Array.isArray(extraUi.external)
                ? [...new Set([...baseExternal, ...extraUi.external])]
                : baseExternal;
            uiOptions = {
                entryPoints: [path.join(cwd, uiEntry)],
                bundle: true,
                outfile: path.join(cwd, manifest.ui),
                platform: 'browser',
                format: 'iife',
                ...extraUi,
                external: mergedExternal,
            };
        }
    }

    return { manifest, manifestPath, mainOptions, uiOptions };
}

export function packGdpkg(cwd = process.cwd(), manifest) {
    const outFile = path.join(cwd, `${manifest.id}.gdpkg`);
    const manifestPath = path.join(cwd, 'manifest.json');
    const distPath = path.join(cwd, 'dist');
    const assetsPath = path.join(cwd, 'assets');

    const zip = new AdmZip();
    zip.addLocalFile(manifestPath);

    if (fs.existsSync(distPath)) {
        zip.addLocalFolder(distPath, 'dist');
    } else {
        throw new Error('dist/ directory not found. Run build first.');
    }

    if (fs.existsSync(assetsPath)) {
        zip.addLocalFolder(assetsPath, 'assets');
    }

    const buffer = zip.toBuffer();
    fs.writeFileSync(outFile, buffer);
    const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');

    return { outFile, sha256, size: buffer.length };
}

export async function bundleAndPackPackage(cwd = process.cwd()) {
    const { manifest, mainOptions, uiOptions } = resolvePackageBuildOptions(cwd);
    await esbuild.build(mainOptions);
    if (uiOptions) {
        await esbuild.build(uiOptions);
    }
    return packGdpkg(cwd, manifest);
}

export async function createWatchContexts(cwd = process.cwd(), onRebuild) {
    const { manifest, mainOptions, uiOptions } = resolvePackageBuildOptions(cwd);
    const notifyPlugin = {
        name: 'gravity-notify',
        setup(build) {
            build.onEnd((result) => {
                if (typeof onRebuild === 'function') {
                    onRebuild(result);
                }
            });
        },
    };

    const contexts = [];
    const mainCtx = await esbuild.context({
        ...mainOptions,
        plugins: [...(mainOptions.plugins || []), notifyPlugin],
    });
    contexts.push(mainCtx);

    if (uiOptions) {
        const uiCtx = await esbuild.context({
            ...uiOptions,
            plugins: [...(uiOptions.plugins || []), notifyPlugin],
        });
        contexts.push(uiCtx);
    }

    return { manifest, contexts };
}
