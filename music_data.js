/* ============================================================
   MEINE PLATTEN  –  music_data.js
   ============================================================
   Neueste Platte immer OBEN eintragen.
   format: "vinyl" oder "cd"
   img:    Pfad zum Cover (z.B. "musicimages/name.webp"),
           leer lassen = Platzhalter
   ============================================================ */

const collection = [
    {
        artist: "Luther Vandross",
        album:  "Never Too Much",
        type:   "LP",
        date:   "30.05",
        format: "vinyl",
        img:    "musicimages/nevertoomuch.webp",
        review: "Der Song Never Too Much ist einfach Legendär. Und als ich gesehen habe das die Vinyl nur 6 € kostet musste ich sie mitnehmen."
    }
];


/* ============================================================
   AB HIER NUR DIE ANZEIGE
   ============================================================ */

const FALLBACK_IMG = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='200'%3E%3Crect width='200' height='200' fill='%23ddd'/%3E%3Ctext x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' font-family='monospace' font-size='11' fill='%23999'%3Eno cover%3C/text%3E%3C/svg%3E";

function escHtml(str) {
    return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function formatLabel(format) {
    return format === 'vinyl' ? '🔴 VINYL' : '🔵 CD';
}

function loadLatest() {
    const container = document.getElementById('latest-container');
    container.innerHTML = '';

    if (collection.length === 0) {
        container.innerHTML = '<p>Noch keine Einträge vorhanden.</p>';
        return;
    }

    collection.forEach(function (item, index) {
        if (index === 1) {
            const sep = document.createElement('h3');
            sep.className = 'archive-heading';
            sep.textContent = 'Archiv';
            container.appendChild(sep);
        }

        const card = document.createElement('div');
        card.className = 'latest-card';
        card.innerHTML = `
            <div class="latest-img">
                <img src="${escHtml(item.img || FALLBACK_IMG)}" alt="Cover: ${escHtml(item.album)}" loading="lazy"
                     onerror="this.onerror=null;this.src='${FALLBACK_IMG}'">
            </div>
            <div class="latest-info">
                <div class="meta">
                    ${item.date ? `<span class="date">${escHtml(item.date)}</span>` : ''}
                    <span class="tag">[ ${formatLabel(item.format)}${item.type ? ' · ' + escHtml(item.type) : ''} ]</span>
                </div>
                <h2>${escHtml(item.artist)}</h2>
                <h3>${escHtml(item.album)}</h3>
                ${item.review ? `<p class="review">"${escHtml(item.review)}"</p>` : ''}
            </div>
        `;
        container.appendChild(card);
    });
}

function loadTable(filter) {
    const tbody = document.getElementById('collection-table-body');
    tbody.innerHTML = '';

    collection
        .filter(function (item) { return filter === 'all' || item.format === filter; })
        .forEach(function (item) {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${escHtml(item.artist)}</td>
                <td>${escHtml(item.album)}</td>
                <td>${formatLabel(item.format)}</td>
            `;
            tbody.appendChild(row);
        });
}

function filterTable(format) {
    document.querySelectorAll('.filter-btn').forEach(function (b) { b.classList.remove('active'); });
    document.getElementById('filter-' + format).classList.add('active');
    loadTable(format);
}

function switchTab(tabName) {
    document.querySelectorAll('.nav-btn').forEach(function (b) { b.classList.remove('active'); });
    document.getElementById('view-latest').style.display = tabName === 'latest' ? 'block' : 'none';
    document.getElementById('view-collection').style.display = tabName === 'latest' ? 'none' : 'block';
    document.getElementById('btn-' + tabName).classList.add('active');
}

loadLatest();
loadTable('all');
