import fs from 'node:fs';
import AdmZip from 'adm-zip';

export const MAX_GDPKG_BYTES = 15 * 1024 * 1024;
export const UNSAFE_CSS_VALUE = /url\s*\(|@import|expression\s*\(|[;{}]|javascript:/i;

const CAPABILITY_RULES = [
    { pattern: /gravityDock\.fs\.(?:readFile|listDir|stat|watch|unwatch|onWatchEvent|getHomeDir|getTempDir)\b/, perms: ['fs:read'] },
    { pattern: /gravityDock\.fs\.(?:writeFile|mkdir|zip|unzip)\b/, perms: ['fs:write'] },
    { pattern: /gravityDock\.fs\.(?:copy|move)\b/, perms: ['fs:manage'] },
    { pattern: /gravityDock\.fs\.trash\b/, perms: ['fs:delete'] },
    { pattern: /gravityDock\.net\.fetch\b/, perms: ['net:fetch'] },
    { pattern: /gravityDock\.shell\.(?:run|abort|onChunk)\b/, perms: ['shell:exec'] },
    { pattern: /gravityDock\.query\.(?:getTemplates|getTemplate|getRecords|getRecord|getRecordById|getFreeNote|watchTemplate)\b/, perms: ['query', 'query:read'] },
    { pattern: /gravityDock\.query\.(?:createRecord|createFreeNote|addFreeNoteCells|updateFreeNoteCell|deleteFreeNoteCell)\b/, perms: ['query', 'query:write'] },
];

export function scanPackageBundle(bundleSource, declaredPermissions = []) {
    const errors = [];
    const warnings = [];
    const permSet = new Set(declaredPermissions);

    if (/\bwindow\.traceReactive\b|\btraceReactive\./.test(bundleSource)) {
        errors.push('bundle references removed legacy global window.traceReactive');
    }

    for (const rule of CAPABILITY_RULES) {
        if (rule.pattern.test(bundleSource)) {
            const satisfied = rule.perms.some((p) => permSet.has(p));
            if (!satisfied) {
                errors.push(`bundle uses API requiring one of [${rule.perms.join(' | ')}] without declaring it in manifest.permissions`);
            }
        }
    }

    if (/\beval\s*\(/.test(bundleSource)) {
        warnings.push('bundle contains eval(...) call');
    }
    if (/\bnew\s+Function\s*\(/.test(bundleSource)) {
        warnings.push('bundle contains new Function(...) call');
    }
    if (/\bXMLHttpRequest\b/.test(bundleSource)) {
        warnings.push('bundle references XMLHttpRequest (use window.gravityDock.net.fetch instead)');
    }
    if (/\bWebSocket\b/.test(bundleSource)) {
        warnings.push('bundle references WebSocket');
    }

    return { errors, warnings };
}

export function scanGdpkgZip(zipPath) {
    const errors = [];
    const warnings = [];

    if (!fs.existsSync(zipPath)) {
        errors.push(`archive not found: ${zipPath}`);
        return { errors, warnings };
    }

    const stat = fs.statSync(zipPath);
    if (stat.size > MAX_GDPKG_BYTES) {
        errors.push(`archive exceeds 15 MB limit (${stat.size} bytes)`);
    }

    const zip = new AdmZip(zipPath);
    for (const entry of zip.getEntries()) {
        if (entry.isDirectory) continue;
        const name = entry.entryName.replace(/\\/g, '/');
        if (name.startsWith('/') || /^[a-zA-Z]:/.test(name) || name.split('/').includes('..')) {
            errors.push(`unsafe zip entry path: ${entry.entryName}`);
            continue;
        }
        const allowed = name === 'manifest.json' || name.startsWith('dist/') || name.startsWith('assets/');
        if (!allowed) {
            warnings.push(`unexpected file in .gdpkg archive: ${name}`);
        }
    }

    return { errors, warnings };
}

export function sanitizeThemeVariables(variables = {}) {
    const errors = [];
    for (const [key, value] of Object.entries(variables)) {
        if (typeof value === 'string' && UNSAFE_CSS_VALUE.test(value)) {
            errors.push(`unsafe CSS value for '${key}': ${value}`);
        }
    }
    return errors;
}
