/* ============================================================
   MUSIK DATENBANK  –  music_data.js
   ============================================================
   Wie es funktioniert:
   1. Trage deine Einträge in defaultData ein (neueste OBEN).
   2. Nutze den "+ Eintrag hinzufügen"-Button für schnelles
      Hinzufügen – die Daten landen im Browser-Speicher.
   3. Klicke "Als JS-Code kopieren" und füge das Ergebnis
      hier als defaultData ein → Datei hochladen → fertig!

   Format-Werte: "vinyl"  oder  "cd"
   ============================================================ */

const defaultData = [
    {
        "artist": "Luther Vandross",
        "album": "Never Too Much",
        "type": "LP",
        "date": "30.05",
        "format": "vinyl",
        "img": "musicimages/nevertoomuch.webp",
        "review": "Der Song Never Too Much ist einfach Legendär. Und als ich gesehen habe das die Vinyl nur 6 € kostet musste ich sie mitnehmen."
    }
];

/* ============================================================
   AB HIER NICHTS ÄNDERN
   ============================================================ */

// v2 → ignoriert veraltete localStorage-Daten aus v1
const STORAGE_KEY = 'jan_music_collection_v2';

// Eingebetteter SVG-Platzhalter – kein Netzwerkrequest nötig
const FALLBACK_IMG = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='200'%3E%3Crect width='200' height='200' fill='%23ddd'/%3E%3Ctext x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' font-family='monospace' font-size='11' fill='%23999'%3Eno cover%3C/text%3E%3C/svg%3E";

// Daten laden: localStorage + defaultData zusammenführen.
// Neue Einträge aus der Datei werden IMMER übernommen –
// egal was im localStorage steht.
function getCollection() {
    try {
        const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');

        if (!stored) {
            // Erstmalige Nutzung: defaultData direkt speichern
            saveCollection(defaultData.slice());
            return defaultData.slice();
        }

        // Prüfen ob defaultData Einträge hat die noch nicht gespeichert sind
        const storedKeys = new Set(stored.map(i => i.artist + '|||' + i.album));
        const newEntries = defaultData.filter(i => !storedKeys.has(i.artist + '|||' + i.album));

        if (newEntries.length > 0) {
            // Neue Einträge vorne einfügen (neueste zuerst)
            const merged = [...newEntries, ...stored];
            saveCollection(merged);
            return merged;
        }

        return stored;
    } catch(e) { /* ignorieren */ }
    return defaultData.slice();
}

function saveCollection(data) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch(e) {
        showToast('⚠ Fehler beim Speichern (localStorage voll?)');
    }
}

// Globales Array – wird von allen Funktionen genutzt
let myCollection = getCollection();

/* ---- VIEWS ---- */

function loadLatest() {
    const container = document.getElementById('latest-container');
    container.innerHTML = '';

    if (myCollection.length === 0) {
        container.innerHTML = '<p>Noch keine Einträge vorhanden.</p>';
        return;
    }

    myCollection.forEach((item, index) => {
        // Trennlinie nach dem neuesten Eintrag
        if (index === 1) {
            const sep = document.createElement('div');
            sep.innerHTML = `<h3 style="margin:40px 0 20px;border-bottom:2px solid #000;padding-bottom:5px;">Archiv</h3>`;
            container.appendChild(sep);
        }

        const card    = document.createElement('div');
        card.className = 'latest-card';

        const icon   = item.format === 'vinyl' ? '🔴' : '🔵';
        const imgSrc = item.img || FALLBACK_IMG;

        card.innerHTML = `
            <div class="latest-img">
                <img src="${escHtml(imgSrc)}" alt="${escHtml(item.album)}"
                     onerror="this.onerror=null;this.src='${FALLBACK_IMG}'">
            </div>
            <div class="latest-info">
                <div class="meta">
                    <span class="date">${escHtml(item.date || '')}</span>
                    <span class="tag">[ ${icon} ${item.format.toUpperCase()} ]</span>
                </div>
                <h2>${escHtml(item.artist)}</h2>
                <h3>${escHtml(item.album)}</h3>
                ${item.review ? `<p class="review">"${escHtml(item.review)}"</p>` : ''}
            </div>
        `;
        container.appendChild(card);
    });
}

let currentFilter = 'all';

function loadTable(filter) {
    if (filter !== undefined) currentFilter = filter;
    const tbody = document.getElementById('collection-table-body');
    tbody.innerHTML = '';

    myCollection.forEach((item, realIndex) => {
        if (currentFilter !== 'all' && item.format !== currentFilter) return;

        const row = document.createElement('tr');
        const fmt = item.format === 'vinyl' ? '🔴 VINYL' : '🔵 CD';

        row.innerHTML = `
            <td>${escHtml(item.artist)}</td>
            <td>${escHtml(item.album)}</td>
            <td>${fmt}</td>
            <td style="text-align:center;">
              <button class="delete-entry-btn"
                      data-index="${realIndex}"
                      onclick="deleteEntry(this)"
                      title="Löschen">✕</button>
            </td>
        `;
        tbody.appendChild(row);
    });
}

function filterTable(format) {
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    document.getElementById('filter-' + format).classList.add('active');
    loadTable(format);
}

function switchTab(tabName) {
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    document.getElementById('view-latest').style.display     = 'none';
    document.getElementById('view-collection').style.display = 'none';

    if (tabName === 'latest') {
        document.getElementById('view-latest').style.display = 'block';
        document.getElementById('btn-latest').classList.add('active');
    } else {
        document.getElementById('view-collection').style.display = 'block';
        document.getElementById('btn-collection').classList.add('active');
    }
}

/* ---- ADMIN MODAL ---- */

function openAdminModal() {
    document.getElementById('adminModal').classList.add('open');
    document.getElementById('f-artist').focus();
}

function closeAdminModal() {
    document.getElementById('adminModal').classList.remove('open');
    clearForm();
}

function clearForm() {
    ['f-artist','f-album','f-type','f-date','f-img','f-review'].forEach(id => {
        document.getElementById(id).value = '';
    });
    document.getElementById('f-format').value = 'vinyl';
}

function submitEntry() {
    const artist = document.getElementById('f-artist').value.trim();
    const album  = document.getElementById('f-album').value.trim();

    if (!artist || !album) {
        showToast('⚠ Künstler und Album sind Pflichtfelder!');
        document.getElementById(!artist ? 'f-artist' : 'f-album').focus();
        return;
    }

    const entry = {
        artist : artist,
        album  : album,
        type   : document.getElementById('f-type').value.trim()   || '',
        date   : document.getElementById('f-date').value.trim()   || '',
        format : document.getElementById('f-format').value,
        img    : document.getElementById('f-img').value.trim()    || '',
        review : document.getElementById('f-review').value.trim() || ''
    };

    myCollection.unshift(entry); // Neueste immer oben
    saveCollection(myCollection);

    loadLatest();
    loadTable();

    closeAdminModal();
    showToast(`✓ "${artist} – ${album}" hinzugefügt!`);
}

function deleteEntry(btn) {
    const index = parseInt(btn.dataset.index, 10);
    const item  = myCollection[index];
    if (!item) return;
    if (!confirm(`"${item.artist} – ${item.album}" wirklich löschen?`)) return;

    myCollection.splice(index, 1);
    saveCollection(myCollection);

    loadLatest();
    loadTable();
    showToast('✓ Eintrag gelöscht.');
}

/* ---- EXPORT ---- */

function exportData() {
    const code = 'const defaultData = ' + JSON.stringify(myCollection, null, 4) + ';';

    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code)
            .then(() => showToast('✓ Code in die Zwischenablage kopiert!'))
            .catch(() => fallbackExport(code));
    } else {
        fallbackExport(code);
    }
}

function fallbackExport(code) {
    const win = window.open('', '_blank');
    if (win) {
        win.document.write(
            '<html><body style="margin:0"><pre style="padding:20px;font-family:monospace;white-space:pre-wrap">'
            + code.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
            + '</pre></body></html>'
        );
        win.document.close();
    } else {
        showToast('⚠ Popup blockiert – bitte in Browsereinstellungen erlauben.');
    }
}

/* ---- HILFSFUNKTIONEN ---- */

function escHtml(str) {
    return String(str)
        .replace(/&/g,'&amp;')
        .replace(/</g,'&lt;')
        .replace(/>/g,'&gt;')
        .replace(/"/g,'&quot;');
}

let toastTimer = null;
function showToast(msg) {
    const old = document.querySelector('.toast');
    if (old) old.remove();
    if (toastTimer) clearTimeout(toastTimer);

    const toast    = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = msg;
    document.body.appendChild(toast);

    toastTimer = setTimeout(() => toast.remove(), 3000);
}

/* ---- START ---- */
loadLatest();
loadTable('all');