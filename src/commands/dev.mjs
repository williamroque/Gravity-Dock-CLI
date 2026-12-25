import fs from 'node:fs';
import path from 'node:path';
import { detectProjectType } from '../lib/detectProject.mjs';
import { createWatchContexts } from '../lib/packageBundler.mjs';
import { getExtensionTargetDir } from '../lib/userDataPath.mjs';
import { buildSnippets, buildStamps, buildTheme } from './build.mjs';

function syncPackageToUserData(cwd, manifest) {
    const destDir = path.join(getExtensionTargetDir('package'), manifest.id);
    fs.mkdirSync(destDir, { recursive: true });
    fs.copyFileSync(path.join(cwd, 'manifest.json'), path.join(destDir, 'manifest.json'));

    const distSrc = path.join(cwd, 'dist');
    const distDest = path.join(destDir, 'dist');
    if (fs.existsSync(distSrc)) {
        fs.rmSync(distDest, { recursive: true, force: true });
        fs.cpSync(distSrc, distDest, { recursive: true });
    }

    const assetsSrc = path.join(cwd, 'assets');
    const assetsDest = path.join(destDir, 'assets');
    if (fs.existsSync(assetsSrc)) {
        fs.rmSync(assetsDest, { recursive: true, force: true });
        fs.cpSync(assetsSrc, assetsDest, { recursive: true });
    }

    return destDir;
}

function syncFileArtifact(type, outFile) {
    const targetDir = getExtensionTargetDir(type);
    fs.mkdirSync(targetDir, { recursive: true });
    const dest = path.join(targetDir, path.basename(outFile));
    fs.copyFileSync(outFile, dest);
    return dest;
}

export async function runDev(_args = [], cwd = process.cwd()) {
    const detected = detectProjectType(cwd);
    if (!detected) {
        throw new Error('Could not detect project type in current directory.');
    }

    if (detected.type === 'package') {
        const { manifest, contexts } = await createWatchContexts(cwd, (result) => {
            if (result.errors.length > 0) {
                console.error(`Build failed with ${result.errors.length} error(s).`);
                return;
            }
            const dest = syncPackageToUserData(cwd, manifest);
            console.log(`Synced to ${dest} — click Reload in Gravity Dock Settings → Packages.`);
        });

        await Promise.all(contexts.map((ctx) => ctx.watch()));
        console.log(`Watching package '${manifest.id}'... Press Ctrl+C to stop.`);
        return;
    }

    const rebuildAndSync = () => {
        const fresh = detectProjectType(cwd);
        let built;
        if (fresh.type === 'theme') built = buildTheme(cwd, fresh.data);
        else if (fresh.type === 'snippets') built = buildSnippets(cwd, fresh.data);
        else built = buildStamps(cwd, fresh.data);

        const dest = syncFileArtifact(fresh.type, built.outFile);
        const hint = fresh.type === 'theme'
            ? 'Space Theme Manager'
            : `Settings → ${fresh.type === 'snippets' ? 'Snippets' : 'Sketch & Tablet'}`;
        console.log(`Synced to ${dest} — click Reload in ${hint}.`);
    };

    rebuildAndSync();
    const watchTarget = detected.type === 'stamps' ? cwd : detected.file;
    let timer = null;
    fs.watch(watchTarget, { recursive: detected.type === 'stamps' }, (_event, filename) => {
        if (filename && /\.(gdtheme|gdsnip|gdstamps|gdpkg)$/.test(filename)) return;
        clearTimeout(timer);
        timer = setTimeout(() => {
            try {
                rebuildAndSync();
            } catch (err) {
                console.error(err?.message || String(err));
            }
        }, 120);
    });

    console.log(`Watching ${detected.type} project... Press Ctrl+C to stop.`);
}
