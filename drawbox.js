/*
   DRAWBOX
   Ursprünglich von jhorn.net, gepflegt von 3maqi.art (https://3maqi.art/a/drawbox.html).
   Für ichbinjan.com umgestaltet.

   Ablauf: Bild -> Imgur -> Link in Google Formular -> Galerie liest die Google Tabelle.
   Unpassende Bilder: Zeile in der Google Tabelle löschen.
*/

const GOOGLE_FORM_ID = "1FAIpQLSe42TbXfk-cllt_o0dDAGnF4f2n2PNE8TWxPOC1EbU9FDKcTw";
const ENTRY_ID = "entry.1745226169";
const GOOGLE_SHEET_ID = "1yp_KzTjfnZOD258Z6PyBOMjGGrzHK4LF83zdBLP2vcs";
const DISPLAY_IMAGES = true;
const CLIENT_ID = "b4fb95e0edc434c";

const GOOGLE_SHEET_URL = "https://docs.google.com/spreadsheets/d/" + GOOGLE_SHEET_ID + "/export?format=csv";
const GOOGLE_FORM_URL = "https://docs.google.com/forms/d/e/" + GOOGLE_FORM_ID + "/formResponse";

const COLORS = ["#000000", "#ffffff", "#8a8a8a", "#e8282b", "#ff8a00", "#ffd400",
                "#2fbf4a", "#1e9bff", "#2b3bd1", "#9b3bd1", "#ff5fb0", "#7a4a22"];

const canvas = document.getElementById("drawboxcanvas");
const ctx = canvas.getContext("2d");
const statusText = document.getElementById("status");
const submitButton = document.getElementById("submit");
const sizeInput = document.getElementById("size");
const eraserBtn = document.getElementById("eraser");

let color = "#000000";
let erasing = false;
let drawing = false;
let hasDrawn = false;
let lastX = 0;
let lastY = 0;
const history = [];

function fillWhite() {
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}
fillWhite();

// ---- Farben ----
const swatches = document.getElementById("swatches");
const customBtn = swatches.querySelector(".custom");

function selectSwatch(btn, c) {
  color = c;
  erasing = false;
  eraserBtn.classList.remove("active");
  swatches.querySelectorAll(".swatch").forEach(function (s) { s.classList.remove("active"); });
  btn.classList.add("active");
  updatePreview();
}

COLORS.forEach(function (c, i) {
  const b = document.createElement("button");
  b.className = "swatch" + (i === 0 ? " active" : "");
  b.style.background = c;
  b.title = c;
  b.setAttribute("aria-label", "Farbe " + c);
  b.addEventListener("click", function () { selectSwatch(b, c); });
  swatches.insertBefore(b, customBtn);
});

document.getElementById("customColor").addEventListener("input", function (e) {
  selectSwatch(customBtn, e.target.value);
});

// ---- Pinsel ----
function updatePreview() {
  const dot = document.querySelector("#sizePreview span");
  const s = Math.max(2, Math.min(40, sizeInput.value * (canvas.getBoundingClientRect().width / canvas.width)));
  dot.style.width = s + "px";
  dot.style.height = s + "px";
  dot.style.background = erasing ? "#fff" : color;
  dot.style.border = (erasing || color.toLowerCase() === "#ffffff") ? "1px solid #000" : "none";
}
sizeInput.addEventListener("input", updatePreview);
window.addEventListener("resize", updatePreview);
updatePreview();

eraserBtn.addEventListener("click", function () {
  erasing = !erasing;
  eraserBtn.classList.toggle("active", erasing);
  updatePreview();
});

// ---- Malen (Maus, Finger und Stift) ----
function pos(e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - r.left) * (canvas.width / r.width),
    y: (e.clientY - r.top) * (canvas.height / r.height)
  };
}

function strokeTo(x, y) {
  ctx.strokeStyle = erasing ? "#ffffff" : color;
  ctx.lineWidth = sizeInput.value;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(lastX, lastY);
  ctx.lineTo(x, y);
  ctx.stroke();
  lastX = x;
  lastY = y;
}

canvas.addEventListener("pointerdown", function (e) {
  e.preventDefault();
  canvas.setPointerCapture(e.pointerId);
  history.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
  if (history.length > 30) history.shift();
  drawing = true;
  const p = pos(e);
  lastX = p.x;
  lastY = p.y;
  strokeTo(p.x + 0.01, p.y + 0.01);   // ein Klick macht einen Punkt
  hasDrawn = true;
});

canvas.addEventListener("pointermove", function (e) {
  if (!drawing) return;
  const p = pos(e);
  strokeTo(p.x, p.y);
});

["pointerup", "pointercancel"].forEach(function (t) {
  canvas.addEventListener(t, function () { drawing = false; });
});

document.getElementById("undo").addEventListener("click", function () {
  if (history.length) ctx.putImageData(history.pop(), 0, 0);
});

document.getElementById("clear").addEventListener("click", function () {
  if (!hasDrawn) return;
  history.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
  fillWhite();
});

// Keine fremden Bilder einfügen – nur selbst malen
ctx.drawImage = function () {
  console.warn("noo >:(");
};

// ---- Abschicken ----
function isBlank() {
  const d = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  for (let i = 0; i < d.length; i += 16) {
    if (d[i] !== 255 || d[i + 1] !== 255 || d[i + 2] !== 255) return false;
  }
  return true;
}

submitButton.addEventListener("click", async function () {
  if (isBlank()) {
    statusText.textContent = "Mal erst was ☻";
    return;
  }

  submitButton.disabled = true;
  statusText.textContent = "Wird hochgeladen …";

  try {
    const blob = await new Promise(function (res) { canvas.toBlob(res, "image/png"); });
    const formData = new FormData();
    formData.append("image", blob, "drawing.png");

    const response = await fetch("https://api.imgur.com/3/image", {
      method: "POST",
      headers: { Authorization: "Client-ID " + CLIENT_ID },
      body: formData
    });
    const data = await response.json();
    if (!data.success) throw new Error("Imgur upload failed");

    const googleFormData = new FormData();
    googleFormData.append(ENTRY_ID, data.data.link);
    await fetch(GOOGLE_FORM_URL, { method: "POST", body: googleFormData, mode: "no-cors" });

    statusText.textContent = "Danke! Dein Bild ist angekommen ☻";
    history.length = 0;
    fillWhite();
    hasDrawn = false;
    setTimeout(fetchImages, 2500);
  } catch (error) {
    console.error(error);
    statusText.textContent = "Hat leider nicht geklappt. Versuch es gleich nochmal.";
  } finally {
    submitButton.disabled = false;
  }
});

// ---- Galerie ----
// Nur echte Imgur-Bildlinks anzeigen. Das Formular ist öffentlich,
// deshalb wird alles andere ignoriert (Schutz vor eingeschleustem Code).
const IMGUR_LINK = /^https:\/\/i\.imgur\.com\/[A-Za-z0-9]+\.(png|jpe?g|gif)$/;

async function fetchImages() {
  const gallery = document.getElementById("gallery");
  if (!DISPLAY_IMAGES) {
    gallery.textContent = "";
    return;
  }

  try {
    const csv = await (await fetch(GOOGLE_SHEET_URL, { cache: "no-store" })).text();
    const rows = csv.replace(/\r/g, "").split("\n").slice(1);
    const items = [];

    rows.forEach(function (row) {
      const cols = row.split(",");
      if (cols.length < 2) return;
      const url = cols[1].trim().replace(/"/g, "");
      if (!IMGUR_LINK.test(url)) return;
      items.push({ url: url, time: cols[0].trim().split(" ")[0] });
    });

    gallery.innerHTML = "";
    if (!items.length) {
      gallery.innerHTML = '<p class="gallery-msg">Noch keine Bilder – mal das erste!</p>';
      return;
    }

    items.reverse().forEach(function (item) {
      const fig = document.createElement("figure");
      fig.className = "drawing";
      const img = document.createElement("img");
      img.src = item.url;
      img.alt = "Gemaltes Bild";
      img.loading = "lazy";
      const cap = document.createElement("figcaption");
      cap.textContent = item.time;
      fig.appendChild(img);
      fig.appendChild(cap);
      gallery.appendChild(fig);
    });
  } catch (error) {
    console.error("Error fetching images:", error);
    gallery.innerHTML = '<p class="gallery-msg">Galerie konnte nicht geladen werden.</p>';
  }
}

fetchImages();
