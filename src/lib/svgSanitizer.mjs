export const MAX_SVG_BYTES = 512 * 1024;
export const MAX_SVG_NODES = 2000;
export const MAX_PACK_STAMPS = 500;

export const PACK_ID_RE = /^[a-zA-Z0-9._-]+$/;
export const TRIGGER_STYLE_RE = /^[a-z0-9][a-z0-9_-]*$/;

export const BUILTIN_TRIGGERS = new Set([
    'axes2d',
    'axes3d',
    'numline',
    'unitcircle',
    'venn2',
    'venn3',
    'comm',
    'map',
]);

export const DANGEROUS_TAGS = new Set([
    'script',
    'foreignobject',
    'iframe',
    'object',
    'embed',
    'animate',
    'animatetransform',
    'animatemotion',
    'set',
    'audio',
    'video',
    'canvas',
    'link',
    'meta',
]);

export function isSafeRelativePath(rel) {
    if (!rel || typeof rel !== 'string') return false;
    if (rel.startsWith('/') || rel.startsWith('\\') || /^[a-zA-Z]:/.test(rel)) return false;
    const parts = rel.replace(/\\/g, '/').split('/');
    return !parts.some((p) => p === '..' || p === '' || p.startsWith('.'));
}

export function validateSvgContent(filePath, content) {
    const errors = [];
    const warnings = [];
    const byteLength = Buffer.byteLength(content, 'utf8');

    if (byteLength === 0) {
        errors.push(`${filePath}: SVG file is empty`);
        return { errors, warnings, nodeCount: 0, byteLength };
    }
    if (byteLength > MAX_SVG_BYTES) {
        errors.push(`${filePath}: exceeds ${Math.round(MAX_SVG_BYTES / 1024)} KB limit (${byteLength} bytes)`);
    }

    const stripped = content.replace(/<!--[\s\S]*?-->/g, '');
    const openSvgMatch = stripped.match(/<svg\b([^>]*)>/i);
    if (!openSvgMatch) {
        errors.push(`${filePath}: missing root <svg> element`);
        return { errors, warnings, nodeCount: 0, byteLength };
    }

    const rootAttrs = openSvgMatch[1];
    const vbMatch = rootAttrs.match(/\bviewBox\s*=\s*['"]([^'"]+)['"]/i);
    if (!vbMatch) {
        warnings.push(`${filePath}: missing viewBox attribute on root <svg>`);
    } else {
        const nums = vbMatch[1].trim().split(/[\s,]+/).map(Number);
        if (nums.length !== 4 || !nums.every(Number.isFinite) || nums[2] <= 0 || nums[3] <= 0) {
            errors.push(`${filePath}: invalid viewBox '${vbMatch[1]}'`);
        }
    }

    if (/\b(?:fill|stroke|stroke-width)\s*=/i.test(rootAttrs)) {
        warnings.push(`${filePath}: move fill/stroke attributes from root <svg> onto an inner <g> so raw SVG mode preserves them`);
    }

    const tagRe = /<\s*([a-zA-Z][\w:-]*)(\s[^>]*)?>/g;
    let match;
    let nodeCount = 0;
    while ((match = tagRe.exec(stripped)) !== null) {
        nodeCount += 1;
        const tag = match[1].toLowerCase();
        const attrs = match[2] || '';

        if (DANGEROUS_TAGS.has(tag)) {
            errors.push(`${filePath}: forbidden <${tag}> element`);
        }
        if (/\bon[a-z]+\s*=/i.test(attrs)) {
            errors.push(`${filePath}: inline event handler attribute in <${tag}>`);
        }
        if (/(?:href|xlink:href)\s*=\s*['"]\s*(?:https?:|\/\/|javascript:|vbscript:|data:text\/html)/i.test(attrs)) {
            errors.push(`${filePath}: forbidden external or script URL in <${tag}>`);
        }
        if (/url\s*\(\s*['"]?\s*(?:https?:|javascript:|data:text)/i.test(attrs) || /@import|expression\s*\(/i.test(attrs)) {
            errors.push(`${filePath}: forbidden CSS url/@import/expression in <${tag}>`);
        }
    }

    if (nodeCount > MAX_SVG_NODES) {
        errors.push(`${filePath}: exceeds ${MAX_SVG_NODES} node limit (${nodeCount} nodes)`);
    }

    if (!/<\/svg\s*>/i.test(stripped)) {
        errors.push(`${filePath}: missing closing </svg> tag`);
    }

    return { errors, warnings, nodeCount, byteLength };
}
