/**
 * UK SHOWROOM MANAGEMENT SYSTEM - CONFIGURATION
 * Handles remote Supabase Project URL, Publishable Key, and theme settings.
 */

const CONFIG_STORAGE_KEY = 'uk_showroom_supabase_config';
const THEME_STORAGE_KEY = 'uk_showroom_theme';

// Configured with remote Supabase project provided by user
const DEFAULT_CONFIG = {
    supabaseUrl: 'https://kzjzcphuzpgrbssgwcgj.supabase.co',
    supabaseAnonKey: 'sb_publishable_rpj64kGViN_96zQVweVWJg_cNpIGaAO'
};

class ConfigManager {
    constructor() {
        this.config = this.loadConfig();
    }

    loadConfig() {
        try {
            const saved = localStorage.getItem(CONFIG_STORAGE_KEY);
            if (saved) {
                const parsed = JSON.parse(saved);
                if (parsed.supabaseUrl && parsed.supabaseAnonKey) {
                    return parsed;
                }
            }
        } catch (e) {
            console.warn('Failed to load Supabase config from localStorage:', e);
        }
        return { ...DEFAULT_CONFIG };
    }

    saveConfig(url, anonKey) {
        const cleanUrl = (url || '').trim().replace(/\/+$/, '');
        const cleanKey = (anonKey || '').trim();

        this.config = {
            supabaseUrl: cleanUrl || DEFAULT_CONFIG.supabaseUrl,
            supabaseAnonKey: cleanKey || DEFAULT_CONFIG.supabaseAnonKey
        };

        localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(this.config));
        return true;
    }

    clearConfig() {
        localStorage.removeItem(CONFIG_STORAGE_KEY);
        this.config = { ...DEFAULT_CONFIG };
    }

    isConfigured() {
        return !!(this.config.supabaseUrl && this.config.supabaseAnonKey && this.config.supabaseUrl.startsWith('http'));
    }

    getUrl() {
        return this.config.supabaseUrl;
    }

    getAnonKey() {
        return this.config.supabaseAnonKey;
    }

    // THEME MANAGEMENT (Light / Dark)
    getTheme() {
        const saved = localStorage.getItem(THEME_STORAGE_KEY);
        if (saved === 'light' || saved === 'dark') {
            return saved;
        }
        // Default to light or system preference
        return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }

    setTheme(theme) {
        localStorage.setItem(THEME_STORAGE_KEY, theme);
        document.documentElement.setAttribute('data-theme', theme);
        return theme;
    }

    toggleTheme() {
        const current = this.getTheme();
        const next = current === 'dark' ? 'light' : 'dark';
        this.setTheme(next);
        return next;
    }
}

// Global singleton instance
window.ShowroomConfig = new ConfigManager();
