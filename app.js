// SAMPLE INITIAL DATA
const SAMPLE_BUGS = [
    {
        id: "bug-1",
        title: "Broken payment button on checkout page",
        description: "Stripe integration spins indefinitely when submitting a payment on mobile Safari. The API requests are failing with a 402 error.",
        priority: "High",
        status: "Open",
        createdAt: new Date(Date.now() - 3600000 * 24).toISOString()
    },
    {
        id: "bug-2",
        title: "Filter dropdown is unresponsive in product grid",
        description: "Clicking the 'Size' or 'Color' filter dropdown in the product list page does not open the filter menu. Works on desktop but not tablet.",
        priority: "Medium",
        status: "Open",
        createdAt: new Date(Date.now() - 3600000 * 6).toISOString()
    },
    {
        id: "bug-3",
        title: "Typo in dashboard disclaimer tooltip",
        description: "Corrected 'disclamer' to 'disclaimer' in the analytics card description popup.",
        priority: "Low",
        status: "Resolved",
        createdAt: new Date(Date.now() - 3600000 * 48).toISOString()
    }
];

// STATE MANAGEMENT
let bugs = [];
let activeFilters = {
    search: "",
    priority: "all",
    status: "all",
    sortBy: "default"
};
let realtimeChannel = null;

// SELECT DOM ELEMENTS
const bugCardsContainer = document.getElementById("bug-cards-container");
const emptyState = document.getElementById("empty-state");
const searchInput = document.getElementById("search-input");
const searchClearBtn = document.getElementById("search-clear-btn");
const priorityFilters = document.getElementById("priority-filters");
const statusFilters = document.getElementById("status-filters");
const sortSelect = document.getElementById("sort-select");
const bugForm = document.getElementById("bug-report-form");
const formTitle = document.getElementById("form-title");
const formDescription = document.getElementById("form-description");
const formPriority = document.getElementById("form-priority");
const formStatus = document.getElementById("form-status");
const titleError = document.getElementById("title-error");
const themeToggle = document.getElementById("theme-toggle");
const galleryCountBadge = document.getElementById("gallery-count-badge");

// METRICS DOM ELEMENTS
const countTotal = document.getElementById("count-total");
const countOpen = document.getElementById("count-open");
const countResolved = document.getElementById("count-resolved");
const countHigh = document.getElementById("count-high");

// DATABASE SETUP DOM ELEMENTS
const dbModal = document.getElementById("db-modal");
const dbStatusBtn = document.getElementById("db-status-btn");
const closeDbModal = document.getElementById("close-db-modal");
const dbConfigForm = document.getElementById("db-config-form");
const dbUrlInput = document.getElementById("db-url");
const dbKeyInput = document.getElementById("db-key");
const dbUrlError = document.getElementById("db-url-error");
const dbKeyError = document.getElementById("db-key-error");
const disconnectDbBtn = document.getElementById("disconnect-db");
const seedDataSection = document.getElementById("seed-data-section");
const seedDbBtn = document.getElementById("seed-db-btn");

// ─── TOAST NOTIFICATION SYSTEM ───────────────────────────────────────────────
function showToast(message, type = "success") {
    // Remove any existing toast
    const existing = document.getElementById("bugify-toast");
    if (existing) existing.remove();

    const toast = document.createElement("div");
    toast.id = "bugify-toast";
    toast.className = `bugify-toast toast-${type}`;

    const icons = { success: "check-circle", error: "alert-circle", info: "info" };
    toast.innerHTML = `
        <i data-lucide="${icons[type] || 'info'}"></i>
        <span>${message}</span>
    `;
    document.body.appendChild(toast);

    if (window.lucide) window.lucide.createIcons();

    // Animate in
    requestAnimationFrame(() => {
        requestAnimationFrame(() => toast.classList.add("toast-visible"));
    });

    // Auto-remove after 3.5s
    setTimeout(() => {
        toast.classList.remove("toast-visible");
        setTimeout(() => toast.remove(), 400);
    }, 3500);
}

// ─── LOCAL STORAGE & DATA LOADING ────────────────────────────────────────────
function loadLocalFallback() {
    const savedBugs = localStorage.getItem("bugify_data");
    if (savedBugs) {
        try {
            bugs = JSON.parse(savedBugs);
        } catch (e) {
            console.error("Error parsing bugs from local storage, loading samples", e);
            bugs = [...SAMPLE_BUGS];
            saveToLocalStorage();
        }
    } else {
        bugs = [...SAMPLE_BUGS];
        saveToLocalStorage();
    }
    updateMetrics();
    renderBugs();
}

function saveToLocalStorage() {
    localStorage.setItem("bugify_data", JSON.stringify(bugs));
}

// ─── METRICS CALCULATION ──────────────────────────────────────────────────────
function updateMetrics() {
    const total = bugs.length;
    const open = bugs.filter(b => b.status === "Open").length;
    const resolved = bugs.filter(b => b.status === "Resolved").length;
    const high = bugs.filter(b => b.priority === "High").length;

    animateCounter("count-total", total);
    animateCounter("count-open", open);
    animateCounter("count-resolved", resolved);
    animateCounter("count-high", high);
}

function animateCounter(id, targetValue) {
    const el = document.getElementById(id);
    if (!el) return;
    const startValue = parseInt(el.textContent) || 0;
    if (startValue === targetValue) {
        el.textContent = targetValue;
        return;
    }

    const duration = 400;
    const startTime = performance.now();

    function update(currentTime) {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const ease = progress * (2 - progress);
        const currentCount = Math.floor(startValue + (targetValue - startValue) * ease);
        el.textContent = currentCount;

        if (progress < 1) {
            requestAnimationFrame(update);
        } else {
            el.textContent = targetValue;
        }
    }
    requestAnimationFrame(update);
}

// ─── THEME SYSTEM ─────────────────────────────────────────────────────────────
function initTheme() {
    const savedTheme = localStorage.getItem("bugify_theme") || "dark";
    document.documentElement.setAttribute("data-theme", savedTheme);
}

themeToggle.addEventListener("click", () => {
    const currentTheme = document.documentElement.getAttribute("data-theme");
    const nextTheme = currentTheme === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", nextTheme);
    localStorage.setItem("bugify_theme", nextTheme);
});

// ─── BUG CARD RENDERING ───────────────────────────────────────────────────────
function renderBugs() {
    let filteredBugs = bugs.filter(bug => {
        const matchesSearch = bug.title.toLowerCase().includes(activeFilters.search.toLowerCase()) ||
            (bug.description && bug.description.toLowerCase().includes(activeFilters.search.toLowerCase()));
        const matchesPriority = activeFilters.priority === "all" || bug.priority === activeFilters.priority;
        const matchesStatus = activeFilters.status === "all" || bug.status === activeFilters.status;
        return matchesSearch && matchesPriority && matchesStatus;
    });

    if (activeFilters.sortBy === "title-asc") {
        filteredBugs.sort((a, b) => a.title.localeCompare(b.title));
    } else if (activeFilters.sortBy === "priority-desc") {
        const priorityOrder = { "High": 3, "Medium": 2, "Low": 1 };
        filteredBugs.sort((a, b) => priorityOrder[b.priority] - priorityOrder[a.priority]);
    } else if (activeFilters.sortBy === "status-open") {
        const statusOrder = { "Open": 1, "Resolved": 2 };
        filteredBugs.sort((a, b) => statusOrder[a.status] - statusOrder[b.status]);
    } else {
        filteredBugs.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    bugCardsContainer.innerHTML = "";
    galleryCountBadge.textContent = filteredBugs.length;

    if (filteredBugs.length === 0) {
        emptyState.classList.remove("hidden");
    } else {
        emptyState.classList.add("hidden");

        filteredBugs.forEach(bug => {
            const card = document.createElement("article");
            card.className = `bug-card priority-${bug.priority.toLowerCase()}`;
            card.dataset.id = bug.id;

            let priorityIcon = "info";
            let priorityClass = "badge-priority-low";
            if (bug.priority === "High") {
                priorityIcon = "alert-triangle";
                priorityClass = "badge-priority-high";
            } else if (bug.priority === "Medium") {
                priorityIcon = "help-circle";
                priorityClass = "badge-priority-medium";
            }

            const isResolved = bug.status === "Resolved";
            const statusClass = isResolved ? "badge-status-resolved" : "badge-status-open";
            const statusIcon = isResolved ? "check" : "loader";
            const toggleButtonText = isResolved ? "Mark Open" : "Resolve";
            const toggleButtonIcon = isResolved ? "refresh-cw" : "check";

            card.innerHTML = `
                <div class="card-header-row">
                    <h4 class="bug-title">${escapeHTML(bug.title)}</h4>
                    <button class="bug-action-btn delete-btn" title="Delete bug report" aria-label="Delete bug report">
                        <i data-lucide="trash-2"></i>
                    </button>
                </div>
                <p class="bug-desc">${bug.description ? escapeHTML(bug.description) : "<em>No description provided.</em>"}</p>
                <div class="card-footer">
                    <span class="badge ${priorityClass}">
                        <i data-lucide="${priorityIcon}"></i>
                        ${bug.priority}
                    </span>
                    <div class="status-toggle-wrapper">
                        <span class="badge ${statusClass}">
                            <i data-lucide="${statusIcon}"></i>
                            ${bug.status}
                        </span>
                        <button class="btn-status-toggle status-toggle-btn" title="${toggleButtonText}">
                            <i data-lucide="${toggleButtonIcon}"></i>
                            ${toggleButtonText}
                        </button>
                    </div>
                </div>
            `;

            card.querySelector(".delete-btn").addEventListener("click", (e) => {
                e.stopPropagation();
                deleteBug(bug.id);
            });

            card.querySelector(".status-toggle-btn").addEventListener("click", (e) => {
                e.stopPropagation();
                toggleBugStatus(bug.id);
            });

            card.addEventListener("click", () => {
                toggleBugStatus(bug.id);
            });

            bugCardsContainer.appendChild(card);
        });
    }

    if (window.lucide) {
        window.lucide.createIcons();
    }
}

function escapeHTML(str) {
    return str.replace(/[&<>'"]/g,
        tag => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            "'": '&#39;',
            '"': '&quot;'
        }[tag] || tag)
    );
}

// ─── DATABASE UTILITIES & REALTIME ───────────────────────────────────────────
async function fetchBugs() {
    if (!window.supabaseClient) return;

    try {
        const { data, error } = await window.supabaseClient
            .from("bugs")
            .select("*")
            .order("created_at", { ascending: false });

        if (error) {
            console.error("Error fetching bugs from database:", error);
            loadLocalFallback();
            return;
        }

        bugs = data.map(dbBug => ({
            id: dbBug.id,
            title: dbBug.title,
            description: dbBug.description || "",
            priority: dbBug.priority,
            status: dbBug.status,
            createdAt: dbBug.created_at
        }));

        updateMetrics();
        renderBugs();
    } catch (e) {
        console.error("Fetch query failed:", e);
        loadLocalFallback();
    }
}

function subscribeToRealtime() {
    if (!window.supabaseClient) return;

    if (realtimeChannel) {
        unsubscribeRealtime();
    }

    try {
        realtimeChannel = window.supabaseClient
            .channel("bugs-changes-realtime")
            .on(
                "postgres_changes",
                { event: "*", schema: "public", table: "bugs" },
                (payload) => {
                    handleRealtimeChange(payload);
                }
            )
            .subscribe();
    } catch (err) {
        console.error("Realtime subscription setup failed:", err);
    }
}

function unsubscribeRealtime() {
    if (realtimeChannel && window.supabaseClient) {
        window.supabaseClient.removeChannel(realtimeChannel);
        realtimeChannel = null;
    }
}

function handleRealtimeChange(payload) {
    const { eventType, new: newRow, old: oldRow } = payload;

    if (eventType === "INSERT") {
        const exists = bugs.some(b => b.id === newRow.id);
        if (!exists) {
            bugs.unshift({
                id: newRow.id,
                title: newRow.title,
                description: newRow.description || "",
                priority: newRow.priority,
                status: newRow.status,
                createdAt: newRow.created_at
            });
        }
    } else if (eventType === "UPDATE") {
        bugs = bugs.map(b => {
            if (b.id === newRow.id) {
                return {
                    id: newRow.id,
                    title: newRow.title,
                    description: newRow.description || "",
                    priority: newRow.priority,
                    status: newRow.status,
                    createdAt: newRow.created_at
                };
            }
            return b;
        });
    } else if (eventType === "DELETE") {
        bugs = bugs.filter(b => b.id !== oldRow.id);
    }

    updateMetrics();
    renderBugs();
}

// ─── BUG MUTATION FUNCTIONS ───────────────────────────────────────────────────
async function deleteBug(id) {
    const card = document.querySelector(`.bug-card[data-id="${id}"]`);
    if (card) {
        card.style.transform = "scale(0.9) translateY(10px)";
        card.style.opacity = "0";
        card.style.transition = "all 0.3s ease";
    }

    setTimeout(async () => {
        if (window.supabaseClient) {
            const { error } = await window.supabaseClient
                .from("bugs")
                .delete()
                .eq("id", id);

            if (error) {
                console.error("Failed to delete bug from Supabase:", error);
                showToast("Delete failed: " + error.message, "error");
                renderBugs();
            }
        } else {
            bugs = bugs.filter(b => b.id !== id);
            saveToLocalStorage();
            updateMetrics();
            renderBugs();
        }
    }, 250);
}

async function toggleBugStatus(id) {
    const bug = bugs.find(b => b.id === id);
    if (!bug) return;

    const targetStatus = bug.status === "Open" ? "Resolved" : "Open";

    if (window.supabaseClient) {
        const { error } = await window.supabaseClient
            .from("bugs")
            .update({ status: targetStatus })
            .eq("id", id);

        if (error) {
            console.error("Failed to update bug status in Supabase:", error);
            showToast("Status update failed: " + error.message, "error");
        }
    } else {
        bugs = bugs.map(b => {
            if (b.id === id) {
                return { ...b, status: targetStatus };
            }
            return b;
        });
        saveToLocalStorage();
        updateMetrics();
        renderBugs();
    }
}

// ─── DATABASE MODAL ───────────────────────────────────────────────────────────
function showDbModal() {
    const { url, key } = getSupabaseConfig();
    dbUrlInput.value = url || "";
    dbKeyInput.value = key || "";

    const modalStatusBar = document.getElementById("modal-connection-status");
    const isConnected = isSupabaseConfigured() && window.supabaseClient;

    if (isConnected) {
        disconnectDbBtn.classList.remove("hidden");
        seedDataSection.classList.remove("hidden");
        if (modalStatusBar) modalStatusBar.classList.remove("hidden");
    } else {
        disconnectDbBtn.classList.add("hidden");
        seedDataSection.classList.add("hidden");
        if (modalStatusBar) modalStatusBar.classList.add("hidden");
    }

    openDbModal();
    if (window.lucide) window.lucide.createIcons();
}

function hideDbModal() {
    dbModal.style.display = "none";
    dbModal.classList.add("hidden");
    clearDbFormErrors();
}

function openDbModal() {
    dbModal.style.display = "";
    dbModal.classList.remove("hidden");
}

function clearDbFormErrors() {
    dbUrlError.textContent = "A valid Supabase Project URL is required";
    dbUrlError.classList.remove("show");
    dbKeyError.classList.remove("show");
    dbUrlInput.parentElement.classList.remove("error");
    dbKeyInput.parentElement.classList.remove("error");
}

dbStatusBtn.addEventListener("click", showDbModal);
closeDbModal.addEventListener("click", hideDbModal);
dbModal.addEventListener("click", (e) => {
    if (e.target === dbModal) hideDbModal();
});

// ─── Connection form submit ───────────────────────────────────────────────────
dbConfigForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearDbFormErrors();

    const urlVal = dbUrlInput.value.trim();
    const keyVal = dbKeyInput.value.trim();

    if (!urlVal) {
        dbUrlInput.parentElement.classList.add("error");
        dbUrlError.textContent = "A valid Supabase Project URL is required";
        dbUrlError.classList.add("show");
        return;
    }
    if (!keyVal) {
        dbKeyInput.parentElement.classList.add("error");
        dbKeyError.classList.add("show");
        return;
    }

    const saveBtn = document.getElementById("connect-db");
    saveBtn.disabled = true;
    saveBtn.innerHTML = `<span class="spinner"></span> Connecting...`;

    let connected = false;

    try {
        const success = saveSupabaseConfig(urlVal, keyVal);
        if (!success) throw new Error("Failed to initialize Supabase client.");

        const { error: pingError } = await window.supabaseClient
            .from("bugs").select("id").limit(1);
        if (pingError) throw new Error(pingError.message);

        connected = true;

    } catch (err) {
        console.error("Connection failed:", err);
        dbUrlInput.parentElement.classList.add("error");
        dbUrlError.textContent = "Connection failed: " + err.message;
        dbUrlError.classList.add("show");
        clearSupabaseConfig();
        updateDbUI();

        saveBtn.disabled = false;
        saveBtn.innerHTML = `<i data-lucide="link-2"></i> Connect`;
        if (window.lucide) window.lucide.createIcons();
        return;
    }

    if (connected) {
        // Flash green for 700ms so user sees success
        saveBtn.innerHTML = `<i data-lucide="check-circle"></i> Connected!`;
        saveBtn.style.background = "hsl(150, 70%, 38%)";
        saveBtn.style.boxShadow = "0 4px 16px hsla(150, 70%, 38%, 0.4)";
        if (window.lucide) window.lucide.createIcons();
        updateDbUI();

        setTimeout(async () => {
            hideDbModal();
            showToast("Connected to Supabase!", "success");
            await fetchBugs();
            subscribeToRealtime();
        }, 700);
    }
});

disconnectDbBtn.addEventListener("click", () => {
    if (confirm("Disconnect database?\n\nThis will stop realtime syncing and fall back to local browser data.")) {
        unsubscribeRealtime();
        clearSupabaseConfig();
        updateDbUI();
        hideDbModal();
        loadLocalFallback();
        showToast("Disconnected from database.", "info");
    }
});

seedDbBtn.addEventListener("click", async () => {
    if (!window.supabaseClient) return;

    seedDbBtn.disabled = true;
    const origHtml = seedDbBtn.innerHTML;
    seedDbBtn.innerHTML = `<span class="spinner"></span> Seeding...`;

    const samples = SAMPLE_BUGS.map(bug => ({
        title: bug.title,
        description: bug.description || "",
        priority: bug.priority,
        status: bug.status
    }));

    try {
        const { error } = await window.supabaseClient
            .from("bugs")
            .insert(samples);

        if (error) {
            showToast("Seeding failed: " + error.message, "error");
        } else {
            showToast("Sample data seeded successfully!", "success");
            hideDbModal();
            await fetchBugs();
        }
    } catch (e) {
        console.error("Failed to seed database table:", e);
        showToast("Seeding failed: " + e.message, "error");
    } finally {
        seedDbBtn.disabled = false;
        seedDbBtn.innerHTML = origHtml;
        if (window.lucide) window.lucide.createIcons();
    }
});

function updateDbUI() {
    if (isSupabaseConfigured() && window.supabaseClient) {
        dbStatusBtn.className = "db-status-btn connected";
        dbStatusBtn.querySelector(".db-status-text").textContent = "Connected";
        dbStatusBtn.setAttribute("title", "Connected to Supabase Database");
    } else {
        dbStatusBtn.className = "db-status-btn disconnected";
        dbStatusBtn.querySelector(".db-status-text").textContent = "Database Setup";
        dbStatusBtn.setAttribute("title", "Supabase Database Settings");
    }
}

// ─── SEARCH & FILTER HANDLERS ─────────────────────────────────────────────────
searchInput.addEventListener("input", (e) => {
    activeFilters.search = e.target.value;
    searchClearBtn.style.display = activeFilters.search.length > 0 ? "flex" : "none";
    renderBugs();
});

searchClearBtn.addEventListener("click", () => {
    searchInput.value = "";
    activeFilters.search = "";
    searchClearBtn.style.display = "none";
    searchInput.focus();
    renderBugs();
});

priorityFilters.addEventListener("click", (e) => {
    const pill = e.target.closest(".filter-pill");
    if (!pill) return;
    priorityFilters.querySelectorAll(".filter-pill").forEach(p => p.classList.remove("active"));
    pill.classList.add("active");
    activeFilters.priority = pill.dataset.priority;
    renderBugs();
});

statusFilters.addEventListener("click", (e) => {
    const pill = e.target.closest(".filter-pill");
    if (!pill) return;
    statusFilters.querySelectorAll(".filter-pill").forEach(p => p.classList.remove("active"));
    pill.classList.add("active");
    activeFilters.status = pill.dataset.status;
    renderBugs();
});

sortSelect.addEventListener("change", (e) => {
    activeFilters.sortBy = e.target.value;
    renderBugs();
});

// ─── BUG FORM ─────────────────────────────────────────────────────────────────
bugForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const titleVal = formTitle.value.trim();
    const descVal = formDescription.value.trim();
    const priorityVal = formPriority.value;
    const statusVal = formStatus.value;

    if (!titleVal) {
        bugForm.querySelector(".form-group").classList.add("error");
        titleError.classList.add("show");
        formTitle.focus();
        return;
    } else {
        bugForm.querySelector(".form-group").classList.remove("error");
        titleError.classList.remove("show");
    }

    const submitBtn = document.getElementById("submit-bug");
    submitBtn.disabled = true;
    submitBtn.innerHTML = `<span class="spinner"></span> Adding Bug...`;

    if (window.supabaseClient) {
        try {
            const { error } = await window.supabaseClient
                .from("bugs")
                .insert([{
                    title: titleVal,
                    description: descVal || null,
                    priority: priorityVal,
                    status: statusVal
                }]);

            if (error) {
                console.error("Failed to insert bug into database:", error);
                showToast("Failed to add bug: " + error.message, "error");
            } else {
                bugForm.reset();
                showToast("Bug report added!", "success");
            }
        } catch (err) {
            console.error("Query execution error:", err);
            showToast("Error: " + err.message, "error");
        }
    } else {
        const newBug = {
            id: "bug-" + Date.now(),
            title: titleVal,
            description: descVal,
            priority: priorityVal,
            status: statusVal,
            createdAt: new Date().toISOString()
        };

        bugs.unshift(newBug);
        saveToLocalStorage();
        updateMetrics();
        renderBugs();
        bugForm.reset();
        showToast("Bug report added!", "success");
    }

    submitBtn.disabled = false;
    submitBtn.innerHTML = `<i data-lucide="plus"></i> Add Bug Report`;
    if (window.lucide) window.lucide.createIcons();
});

formTitle.addEventListener("input", () => {
    if (formTitle.value.trim()) {
        bugForm.querySelector(".form-group").classList.remove("error");
        titleError.classList.remove("show");
    }
});

// ─── APP INITIALIZATION ───────────────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", async () => {
    initTheme();

    const isConfigured = isSupabaseConfigured();

    if (isConfigured) {
        const initialized = initSupabase();
        updateDbUI();
        if (initialized) {
            await fetchBugs();
            subscribeToRealtime();
        } else {
            loadLocalFallback();
        }
    } else {
        updateDbUI();
        loadLocalFallback();
    }

    if (window.lucide) {
        window.lucide.createIcons();
    }
});