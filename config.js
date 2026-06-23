window.supabaseClient = null;

let currentSupabaseUrl = null;
let currentSupabaseKey = null;

// DATABASE CONFIGURATION MANAGER

const CONFIG_KEYS = {
    URL: "bugify_supabase_url",
    KEY: "bugify_supabase_key"
};

// Initial state
window.supabaseClient = null;

/**
 * Checks URL parameters for Supabase credentials and stores them in localStorage.
 */
function checkUrlParameters() {
    try {
        const params = new URLSearchParams(window.location.search);
        const urlParam = params.get("sb_url") || params.get("supabase_url");
        const keyParam = params.get("sb_key") || params.get("supabase_key");
        if (urlParam && keyParam) {
            localStorage.setItem(CONFIG_KEYS.URL, urlParam.trim());
            localStorage.setItem(CONFIG_KEYS.KEY, keyParam.trim());

            // Remove parameters from address bar to keep it clean and prevent leaking credentials
            const cleanUrl = window.location.protocol + "//" + window.location.host + window.location.pathname;
            window.history.replaceState({}, document.title, cleanUrl);
        }
    } catch (e) {
        console.error("Failed to parse URL parameters:", e);
    }
}

const DEFAULT_SUPABASE_URL = "https://igacdemcwcwlzjmrspww.supabase.co";
const DEFAULT_SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlnYWNkZW1jd2N3bHpqbXJzcHd3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODIxMjI3MDksImV4cCI6MjA5NzY5ODcwOX0.aoGfVQSVzjhjROWyqFLdlTOlGGm1Oh5YVsg8cDeIPsc";
/**
 * Checks if Supabase connection details are available.
 */
function isSupabaseConfigured() {
    const url = localStorage.getItem(CONFIG_KEYS.URL) || DEFAULT_SUPABASE_URL;
    const key = localStorage.getItem(CONFIG_KEYS.KEY) || DEFAULT_SUPABASE_KEY;
    return !!(url && key);
}

/**
 * Retrieves the saved credentials.
 */
function getSupabaseConfig() {
    return {
        url: localStorage.getItem(CONFIG_KEYS.URL) || DEFAULT_SUPABASE_URL,
        key: localStorage.getItem(CONFIG_KEYS.KEY) || DEFAULT_SUPABASE_KEY
    };
}

/**
 * Saves credentials to localStorage and returns true if they look valid.
 */
function saveSupabaseConfig(url, key) {
    const cleanUrl = url.trim();
    const cleanKey = key.trim();

    if (
        cleanUrl === currentSupabaseUrl &&
        cleanKey === currentSupabaseKey &&
        window.supabaseClient
    ) {
        return true;
    }

    localStorage.setItem(CONFIG_KEYS.URL, cleanUrl);
    localStorage.setItem(CONFIG_KEYS.KEY, cleanKey);

    return initSupabase();
}

/**
 * Clears database credentials.
 */
function clearSupabaseConfig() {
    localStorage.removeItem(CONFIG_KEYS.URL);
    localStorage.removeItem(CONFIG_KEYS.KEY);
    window.supabaseClient = null;
}

/**
 * Initializes the Supabase client.
 */
function initSupabase() {
    checkUrlParameters();

    const { url, key } = getSupabaseConfig();

    if (!url || !key) {
        return false;
    }

    // already initialized
    if (
        window.supabaseClient &&
        currentSupabaseUrl === url &&
        currentSupabaseKey === key
    ) {
        return true;
    }

    try {
        if (window.supabase && typeof window.supabase.createClient === "function") {
            window.supabaseClient = window.supabase.createClient(
                url,
                key,
                {
                    auth: {
                        persistSession: false
                    }
                }
            );

            currentSupabaseUrl = url;
            currentSupabaseKey = key;

            return true;
        } else {
            console.error("Supabase SDK is not loaded. Ensure the CDN script is included.");
            return false;
        }
    } catch (err) {
        console.error("Failed to initialize Supabase client:", err);
        return false;
    }
}