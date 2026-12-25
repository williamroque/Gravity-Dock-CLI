import fs from 'node:fs';
import path from 'node:path';
import { detectProjectType } from '../lib/detectProject.mjs';
import { formatAjvErrors, validators } from '../lib/schemas.mjs';
import { BUILTIN_TRIGGERS, isSafeRelativePath, validateSvgContent } from '../lib/svgSanitizer.mjs';
import { sanitizeThemeVariables, scanGdpkgZip, scanPackageBundle } from '../lib/securityScan.mjs';

export function validateProject(cwd = process.cwd()) {
    const detected = detectProjectType(cwd);
    if (!detected) {
        return {
            type: null,
            errors: ['Could not detect project type (expected manifest.json, theme.json, or pack.json).'],
            warnings: [],
        };
    }

    const errors = [];
    const warnings = [];
    const { type, data } = detected;

    if (type === 'package') {
        if (!validators.manifest(data)) {
            errors.push(...formatAjvErrors(validators.manifest.errors));
        }
        const mainPath = path.resolve(cwd, data.main || 'dist/index.js');
        if (fs.existsSync(mainPath)) {
            const source = fs.readFileSync(mainPath, 'utf8');
            const scan = scanPackageBundle(source, data.permissions || []);
            errors.push(...scan.errors);
            warnings.push(...scan.warnings);
        } else {
            warnings.push(`built bundle not found at ${data.main} (run 'gravity build' for full bundle scan)`);
        }

        const gdpkgPath = path.join(cwd, `${data.id}.gdpkg`);
        if (fs.existsSync(gdpkgPath)) {
            const zipScan = scanGdpkgZip(gdpkgPath);
            errors.push(...zipScan.errors);
            warnings.push(...zipScan.warnings);
        }

        if (Array.isArray(data.permissions) && (data.permissions.includes('shell:exec') || data.permissions.includes('fs:delete'))) {
            warnings.push(`declares high-risk permissions: ${data.permissions.join(', ')}`);
        }
    } else if (type === 'theme') {
        const stat = fs.statSync(detected.file);
        if (stat.size > 65536) {
            errors.push('theme.json exceeds 64 KB limit');
        }
        if (!validators.theme(data)) {
            errors.push(...formatAjvErrors(validators.theme.errors));
        } else {
            errors.push(...sanitizeThemeVariables(data.variables));
        }
    } else if (type === 'snippets') {
        if (!validators.snippet(data)) {
            errors.push(...formatAjvErrors(validators.snippet.errors));
        } else {
            for (const snip of data.snippets || []) {
                if (snip.triggerType === 'regex') {
                    try {
                        new RegExp(snip.keyword);
                    } catch (err) {
                        errors.push(`invalid regex trigger in '${snip.name}': ${err.message}`);
                    }
                }
                if (snip.templateType === 'script') {
                    warnings.push(`snippet '${snip.name}' uses templateType='script' (requires manual review)`);
                }
            }
        }
    } else if (type === 'stamps') {
        if (!validators.stamp(data)) {
            errors.push(...formatAjvErrors(validators.stamp.errors));
        } else {
            const seenTriggers = new Set();
            for (const stamp of data.stamps || []) {
                if (!isSafeRelativePath(stamp.file)) {
                    errors.push(`unsafe file path: ${stamp.file}`);
                    continue;
                }
                const svgPath = path.join(cwd, stamp.file);
                if (!fs.existsSync(svgPath)) {
                    errors.push(`missing SVG file: ${stamp.file}`);
                    continue;
                }
                const svgRes = validateSvgContent(stamp.file, fs.readFileSync(svgPath, 'utf8'));
                errors.push(...svgRes.errors);
                warnings.push(...svgRes.warnings);

                if (stamp.trigger) {
                    if (BUILTIN_TRIGGERS.has(stamp.trigger)) {
                        warnings.push(`trigger '${stamp.trigger}' collides with a built-in stamp`);
                    }
                    if (seenTriggers.has(stamp.trigger)) {
                        errors.push(`duplicate trigger '${stamp.trigger}'`);
                    }
                    seenTriggers.add(stamp.trigger);
                }
            }
        }
    }

    return { type, data, errors, warnings };
}

export async function runValidate(args = [], cwd = process.cwd()) {
    const strict = args.includes('--strict');
    const result = validateProject(cwd);

    for (const w of result.warnings) console.warn(`WARN  ${w}`);
    for (const e of result.errors) console.error(`ERROR ${e}`);

    console.log(`Validation finished (${result.type || 'unknown'}): ${result.errors.length} error(s), ${result.warnings.length} warning(s).`);
    if (result.errors.length > 0 || (strict && result.warnings.length > 0)) {
        process.exit(1);
    }
    return result;
}
