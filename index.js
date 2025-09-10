import {
    showAddCardView,
    startMasterReview,
    onFlipWrapperClick,
    startBrowser,
    handleAddCardSubmit,
    applyCardTypeLabels,
    loadBrowse,
    renderDecks,
    editCard,
    browseState
} from './card-helpers.js';

// --- GLOBAL VARIABLES & FUNCTIONS ---
window.currentDeck = null;
window.currentCard = null;
window.userDecks = [];
window.sessionReviewed = 0;
window.sessionCorrect = 0;
window.voices = [];
window.speechSynthesis.onvoiceschanged = () => {
    window.voices = window.speechSynthesis.getVoices();
};

const API_BASE = 'api.php';
const INFO_HANDLER = 'info_handler.php';
const views = ['deck-selector-view', 'reviewer-view', 'add-card-view', 'browse-deck-view', 'stats-view'];

window.showView = id => views.forEach(v => {
    const el = document.getElementById(v);
    if (el) el.hidden = (v !== id);
});(function(App) {
    'use strict';

    // --- GLOBAL VARIABLES & FUNCTIONS ---
    // These are attached to the window object to be shared across all scripts
    window.currentDeck = null;
    window.currentCard = null;
    window.userDecks = [];
    window.sessionReviewed = 0;
    window.sessionCorrect = 0;
    window.voices = [];
    window.speechSynthesis.onvoiceschanged = () => {
        window.voices = window.speechSynthesis.getVoices();
    };

    const API_BASE = 'api.php';
    const INFO_HANDLER = 'info_handler.php';
    const views = ['deck-selector-view', 'reviewer-view', 'add-card-view', 'browse-deck-view', 'stats-view'];

    window.showView = id => views.forEach(v => {
        const el = document.getElementById(v);
        if (el) el.hidden = (v !== id);
    });

    window.showToast = msg => {
        const t = document.getElementById('toast');
        if (!t) return;
        t.textContent = msg;
        t.classList.add('show');
        setTimeout(() => t.classList.remove('show'), 2000);
    };

    window.escapeHtml = s => (s || '').replace(/[&<>"']/g, c => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));

    window.updateSessionPill = function() {
        const pill = document.getElementById('session-pill');
        if (!pill) return;
        const acc = window.sessionReviewed ? Math.round((window.sessionCorrect / window.sessionReviewed) * 100) : 0;
        pill.textContent = `${window.sessionReviewed} rev • ${acc}% acierto`;
    };

    window.api = {
        call: async (action, data = {}) => {
            const res = await fetch(`${API_BASE}?action=${encodeURIComponent(action)}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify(data)
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            return res.json();
        },
        get: async (action, params = {}) => {
            const q = new URLSearchParams(params).toString();
            const res = await fetch(`${API_BASE}?action=${encodeURIComponent(action)}${q ? `&${q}` : ''}`, {
                credentials: 'include'
            });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            return res.json();
        }
    };


    // --- APP INITIALIZATION ---
    document.addEventListener('DOMContentLoaded', () => {

        async function showInfoModal(type) {
            const infoContainer = document.getElementById('info-container');
            try {
                const response = await fetch(`${INFO_HANDLER}?action=${type}`);
                if (!response.ok) throw new Error('Network response was not ok');
                const html = await response.text();
                infoContainer.innerHTML = html;
                infoContainer.scrollIntoView({ behavior: 'smooth', block: 'start' });
                infoContainer.querySelector('.close-btn').addEventListener('click', () => infoContainer.innerHTML = '');
            } catch (error) {
                console.error('Failed to fetch info modal:', error);
                infoContainer.innerHTML = `<div class="info-panel"><button class="close-btn">&times;</button><p>Error loading content.</p></div>`;
                infoContainer.querySelector('.close-btn').addEventListener('click', () => infoContainer.innerHTML = '');
            }
        }


        async function showStats() {
            const c = document.getElementById('stats-container');
            c.innerHTML = '<h2>Statistics</h2><p aria-busy="true">Calculating statistics...</p>';
            window.showView('stats-view');
            try {
                const response = await fetch(`${INFO_HANDLER}?action=stats`);
                if (!response.ok) throw new Error('Network response was not ok');
                const html = await response.text();
                c.innerHTML = html;
                
                const statsInfoBtn = document.getElementById('stats-info-btn');
                const statsInfoPanel = document.getElementById('stats-info-panel');
                if (statsInfoBtn && statsInfoPanel) {
                    statsInfoBtn.addEventListener('click', () => {
                        statsInfoPanel.classList.toggle('expanded');
                    });
                }
                c.querySelectorAll('button[data-card-id]').forEach(btn => {
                    btn.addEventListener('click', (e) => App.editCard(e.target.dataset.cardId, e.target));
                });
            } catch (error) {
                console.error("Failed to fetch or render stats:", error);
                c.innerHTML = `<h2>Statistics</h2><p>An error occurred while fetching your stats.</p>`;
            }
        }

        async function handleLogout() {
            window.showToast("Logging out...");
            try {
                await fetch('api.php?action=logout', { method: 'POST', credentials: 'include' });
            } catch (error) {
                console.error("Logout request failed:", error);
            } finally {
                window.location.href = '../login.html';
            }
        }
        
        function attachEventListeners() {
            const addClickAndTouch = (elementId, handler) => {
                const element = document.getElementById(elementId);
                if (element) {
                    element.addEventListener('click', handler);
                    element.addEventListener('touchstart', handler);
                }
            };
    
            addClickAndTouch('logout-btn', (e) => { e.preventDefault(); handleLogout(); });
            addClickAndTouch('stats-btn', showStats);
            addClickAndTouch('help-btn', () => showInfoModal('help'));
            addClickAndTouch('recs-btn', () => showInfoModal('recommendations'));
            addClickAndTouch('science-btn', () => showInfoModal('science'));
            addClickAndTouch('add-card-btn', App.showAddCardView);
            addClickAndTouch('master-review-btn', App.startMasterReview);
            
            const flipWrapper = document.getElementById('flip-wrapper');
            if (flipWrapper) {
                const flipAction = (e) => {
                    e.preventDefault(); 
                    App.onFlipWrapperClick(e);
                };
                flipWrapper.addEventListener('click', App.onFlipWrapperClick);
                flipWrapper.addEventListener('touchstart', flipAction);
            }
    
            addClickAndTouch('back-to-decks-btn', () => window.showView('deck-selector-view'));
            addClickAndTouch('browse-deck-btn', App.startBrowser);
            addClickAndTouch('cancel-add-card-btn', () => window.showView('deck-selector-view'));
            addClickAndTouch('back-to-decks-btn-2', () => window.showView('deck-selector-view'));
            addClickAndTouch('back-to-decks-btn-3', () => window.showView('deck-selector-view'));
            addClickAndTouch('browse-prev', () => { if (App.browseState.page > 1) { App.browseState.page--; App.loadBrowse(); } });
            addClickAndTouch('browse-next', () => { const maxPage = Math.ceil(App.browseState.total / App.browseState.perPage) || 1; if (App.browseState.page < maxPage) { App.browseState.page++; App.loadBrowse(); } });
    
            document.getElementById('add-card-form').addEventListener('submit', App.handleAddCardSubmit);
            document.getElementById('deck-select-in-form').addEventListener('change', () => { document.getElementById('new-deck-name-container').hidden = (document.getElementById('deck-select-in-form').value !== '--new--'); });
            document.getElementById('cardType').addEventListener('change', App.applyCardTypeLabels);
            App.applyCardTypeLabels();
            document.getElementById('browse-search')?.addEventListener('input', () => { App.browseState.page = 1; App.loadBrowse(); });
            document.getElementById('browse-per-page')?.addEventListener('change', () => { App.browseState.page = 1; App.browseState.perPage = parseInt(document.getElementById('browse-per-page').value, 10); App.loadBrowse(); });
    
            document.addEventListener('keydown', (e) => {
                const tag = (document.activeElement.tagName || '').toUpperCase();
                if (tag === 'INPUT' || tag === 'TEXTAREA') return;
                const map = { '1': 'again', '2': 'hard', '3': 'good', '4': 'easy' };
                if (map[e.key]) {
                    const btn = document.querySelector(`#controls button[data-rating="${map[e.key]}"]`);
                    if (btn) { e.preventDefault(); btn.click(); }
                }
            });
        }

        window.api.get('checkAuth').then(u => {
            if (!u || !u.userId) {
                window.location.href = '../login.html';
                return;
            }
            const adminLink = document.getElementById('admin-link');
            const adminPill = document.getElementById('admin-pill');
            if(adminLink) adminLink.hidden = !u.is_admin;
            if(adminPill) adminPill.style.display = u.is_admin ? 'inline-block' : 'none';
            
            attachEventListeners();
            window.api.get('getDecks').then(App.renderDecks);
        }).catch(err => {
            console.error("Authentication check failed:", err);
            document.body.innerHTML = "Error: Could not verify user authentication. Please try logging in again.";
        });

    });

})(window.App);

window.showToast = msg => {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    setTimeout(() => t.classList.remove('show'), 2000);
};

window.escapeHtml = s => (s || '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));

window.updateSessionPill = function() {
    const pill = document.getElementById('session-pill');
    if (!pill) return;
    const acc = window.sessionReviewed ? Math.round((window.sessionCorrect / window.sessionReviewed) * 100) : 0;
    pill.textContent = `${window.sessionReviewed} rev • ${acc}% acierto`;
}

window.api = {
    call: async (action, data = {}) => {
        const res = await fetch(`${API_BASE}?action=${encodeURIComponent(action)}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify(data)
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
    },
    get: async (action, params = {}) => {
        const q = new URLSearchParams(params).toString();
        const res = await fetch(`${API_BASE}?action=${encodeURIComponent(action)}${q ? `&${q}` : ''}`, {
            credentials: 'include'
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
    }
};


// --- APP INITIALIZATION ---
document.addEventListener('DOMContentLoaded', () => {

    async function showInfoModal(type) {
        const infoContainer = document.getElementById('info-container');
        try {
            const response = await fetch(`${INFO_HANDLER}?action=${type}`);
            if (!response.ok) throw new Error('Network response was not ok');
            const html = await response.text();
            infoContainer.innerHTML = html;
            infoContainer.scrollIntoView({ behavior: 'smooth', block: 'start' });
            infoContainer.querySelector('.close-btn').addEventListener('click', () => infoContainer.innerHTML = '');
        } catch (error) {
            console.error('Failed to fetch info modal:', error);
            infoContainer.innerHTML = `<div class="info-panel"><button class="close-btn">&times;</button><p>Error loading content.</p></div>`;
            infoContainer.querySelector('.close-btn').addEventListener('click', () => infoContainer.innerHTML = '');
        }
    }


    async function showStats() {
        const c = document.getElementById('stats-container');
        c.innerHTML = '<h2>Statistics</h2><p aria-busy="true">Calculating statistics...</p>';
        window.showView('stats-view');
        try {
            const response = await fetch(`${INFO_HANDLER}?action=stats`);
            if (!response.ok) throw new Error('Network response was not ok');
            const html = await response.text();
            c.innerHTML = html;
            
            const statsInfoBtn = document.getElementById('stats-info-btn');
            const statsInfoPanel = document.getElementById('stats-info-panel');
            if (statsInfoBtn && statsInfoPanel) {
                statsInfoBtn.addEventListener('click', () => {
                    statsInfoPanel.classList.toggle('expanded');
                });
            }
            c.querySelectorAll('button[data-card-id]').forEach(btn => {
                btn.addEventListener('click', (e) => editCard(e.target.dataset.cardId, e.target));
            });
        } catch (error) {
            console.error("Failed to fetch or render stats:", error);
            c.innerHTML = `<h2>Statistics</h2><p>An error occurred while fetching your stats.</p>`;
        }
    }

    async function handleLogout() {
        window.showToast("Logging out...");
        try {
            await fetch('api.php?action=logout', { method: 'POST', credentials: 'include' });
        } catch (error) {
            console.error("Logout request failed:", error);
        } finally {
            window.location.href = '../login.html';
        }
    }
    
    function attachEventListeners() {
        const addClickAndTouch = (elementId, handler) => {
            const element = document.getElementById(elementId);
            if (element) {
                element.addEventListener('click', handler);
                element.addEventListener('touchstart', handler);
            }
        };

        addClickAndTouch('logout-btn', (e) => { e.preventDefault(); handleLogout(); });
        addClickAndTouch('stats-btn', showStats);
        addClickAndTouch('help-btn', () => showInfoModal('help'));
        addClickAndTouch('recs-btn', () => showInfoModal('recommendations'));
        addClickAndTouch('science-btn', () => showInfoModal('science'));
        addClickAndTouch('add-card-btn', showAddCardView);
        addClickAndTouch('master-review-btn', startMasterReview);
        
        const flipWrapper = document.getElementById('flip-wrapper');
        if (flipWrapper) {
            const flipAction = (e) => {
                e.preventDefault(); 
                onFlipWrapperClick(e);
            };
            flipWrapper.addEventListener('click', onFlipWrapperClick);
            flipWrapper.addEventListener('touchstart', flipAction);
        }

        addClickAndTouch('back-to-decks-btn', () => window.showView('deck-selector-view'));
        addClickAndTouch('browse-deck-btn', startBrowser);
        addClickAndTouch('cancel-add-card-btn', () => window.showView('deck-selector-view'));
        addClickAndTouch('back-to-decks-btn-2', () => window.showView('deck-selector-view'));
        addClickAndTouch('back-to-decks-btn-3', () => window.showView('deck-selector-view'));
        addClickAndTouch('browse-prev', () => { if (browseState.page > 1) { browseState.page--; loadBrowse(); } });
        addClickAndTouch('browse-next', () => { const maxPage = Math.ceil(browseState.total / browseState.perPage) || 1; if (browseState.page < maxPage) { browseState.page++; loadBrowse(); } });

        document.getElementById('add-card-form').addEventListener('submit', handleAddCardSubmit);
        document.getElementById('deck-select-in-form').addEventListener('change', () => { document.getElementById('new-deck-name-container').hidden = (document.getElementById('deck-select-in-form').value !== '--new--'); });
        document.getElementById('cardType').addEventListener('change', applyCardTypeLabels);
        applyCardTypeLabels();
        document.getElementById('browse-search')?.addEventListener('input', () => { browseState.page = 1; loadBrowse(); });
        document.getElementById('browse-per-page')?.addEventListener('change', () => { browseState.page = 1; browseState.perPage = parseInt(document.getElementById('browse-per-page').value, 10); loadBrowse(); });

        document.addEventListener('keydown', (e) => {
            const tag = (document.activeElement.tagName || '').toUpperCase();
            if (tag === 'INPUT' || tag === 'TEXTAREA') return;
            const map = { '1': 'again', '2': 'hard', '3': 'good', '4': 'easy' };
            if (map[e.key]) {
                const btn = document.querySelector(`#controls button[data-rating="${map[e.key]}"]`);
                if (btn) { e.preventDefault(); btn.click(); }
            }
        });
    }

    window.api.get('checkAuth').then(u => {
        if (!u || !u.userId) {
            window.location.href = '../login.html';
            return;
        }
        const adminLink = document.getElementById('admin-link');
        const adminPill = document.getElementById('admin-pill');
        if(adminLink) adminLink.hidden = !u.is_admin;
        if(adminPill) adminPill.style.display = u.is_admin ? 'inline-block' : 'none';
        
        attachEventListeners();
        window.api.get('getDecks').then(renderDecks);
    }).catch(err => {
        console.error("Authentication check failed:", err);
        document.body.innerHTML = "Error: Could not verify user authentication. Please try logging in again.";
    });

});
