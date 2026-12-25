import os from 'node:os';
import path from 'node:path';

export function getUserDataPath() {
    if (process.env.GRAVITY_DOCK_USER_DATA) {
        return path.resolve(process.env.GRAVITY_DOCK_USER_DATA);
    }

    const home = os.homedir();
    if (process.platform === 'darwin') {
        return path.join(home, 'Library', 'Application Support', 'Gravity-Dock');
    }
    if (process.platform === 'win32') {
        const appData = process.env.APPDATA || path.join(home, 'AppData', 'Roaming');
        return path.join(appData, 'Gravity-Dock');
    }
    const configHome = process.env.XDG_CONFIG_HOME || path.join(home, '.config');
    return path.join(configHome, 'Gravity-Dock');
}

export function getExtensionTargetDir(type) {
    const base = getUserDataPath();
    switch (type) {
        case 'package':
            return path.join(base, 'Packages');
        case 'theme':
            return path.join(base, 'Themes');
        case 'snippets':
            return path.join(base, 'Snippets');
        case 'stamps':
            return path.join(base, 'Stamps');
        default:
            throw new Error(`Unknown extension type: ${type}`);
    }
}
