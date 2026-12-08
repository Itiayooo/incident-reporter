import { auth, db } from "./firebase.js";
import {
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    signOut,
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
    collection,
    addDoc,
    serverTimestamp,
    query,
    orderBy,
    onSnapshot
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const authScreen = document.getElementById("auth-screen");
const mainScreen = document.getElementById("main-screen");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const errorBox = document.getElementById("auth-error");

/* ---------- AUTH ---------- */

function showError(err) {
    const messages = {
        "auth/invalid-credential": "Wrong email or password.",
        "auth/email-already-in-use": "That email already has an account.",
        "auth/weak-password": "Password must be at least 6 characters.",
        "auth/invalid-email": "Enter a valid email address.",
        "auth/missing-password": "Enter your password."
    };
    errorBox.textContent = messages[err.code] || err.message;
}

document.getElementById("register-btn").addEventListener("click", async () => {
    errorBox.textContent = "";
    try {
        await createUserWithEmailAndPassword(auth, emailInput.value.trim(), passwordInput.value);
    } catch (err) { showError(err); }
});

document.getElementById("login-btn").addEventListener("click", async () => {
    errorBox.textContent = "";
    try {
        await signInWithEmailAndPassword(auth, emailInput.value.trim(), passwordInput.value);
    } catch (err) { showError(err); }
});

document.getElementById("logout-btn").addEventListener("click", () => signOut(auth));

/* ---------- LIST, FILTERS, DETAIL ---------- */

let incidents = [];
let unsubscribe = null;
let activeCat = "All";

const allList = document.getElementById("all-list");
const mineList = document.getElementById("mine-list");

// Runs on app start and whenever the user logs in or out
onAuthStateChanged(auth, (user) => {
    if (user) {
        authScreen.classList.add("hidden");
        mainScreen.classList.remove("hidden");
        startListening();
    } else {
        if (unsubscribe) unsubscribe();
        incidents = [];
        mainScreen.classList.add("hidden");
        authScreen.classList.remove("hidden");
    }
});

// Live listener: fires now and again whenever anyone adds an incident
function startListening() {
    if (unsubscribe) unsubscribe();
    let firstLoad = true;
    askNotificationPermission();

    const q = query(collection(db, "incidents"), orderBy("createdAt", "desc"));
    unsubscribe = onSnapshot(q, (snap) => {
        incidents = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        render();

        // Skip the first load, otherwise every old incident would notify
        if (!firstLoad) {
            snap.docChanges().forEach((change) => {
                const data = change.doc.data();
                const isMine = data.userId === auth.currentUser.uid;
                if (change.type === "added" && !isMine) notifyNew(data);
            });
        }
        firstLoad = false;
    });
}

function esc(text) {
    const div = document.createElement("div");
    div.textContent = text ?? "";
    return div.innerHTML;
}

function timeText(ts) {
    return ts ? ts.toDate().toLocaleString() : "Just now";
}

function cardHTML(i) {
    return `
    <div class="card" data-id="${i.id}">
      ${i.photo ? `<img src="${i.photo}" alt="">` : ""}
      <span class="badge">${esc(i.category)}</span>
      <p>${esc(i.description)}</p>
      <small>${timeText(i.createdAt)}</small>
    </div>`;
}

function renderList(el, items) {
    el.innerHTML = items.length
        ? items.map(cardHTML).join("")
        : '<p class="empty">No incidents yet.</p>';
}

function render() {
    const filtered = activeCat === "All"
        ? incidents
        : incidents.filter(i => i.category === activeCat);
    renderList(allList, filtered);

    const uid = auth.currentUser ? auth.currentUser.uid : null;
    renderList(mineList, incidents.filter(i => i.userId === uid));
}

// Category chips
document.querySelectorAll(".chip").forEach(chip =>
    chip.addEventListener("click", () => {
        activeCat = chip.dataset.cat;
        document.querySelectorAll(".chip").forEach(c =>
            c.classList.toggle("active", c === chip)
        );
        render();
    })
);

// Open detail when a card is tapped
let returnTab = "all";

document.addEventListener("click", (e) => {
    const card = e.target.closest(".card");
    if (card) openDetail(card.dataset.id);
});

function openDetail(id) {
    const i = incidents.find(x => x.id === id);
    if (!i) return;

    returnTab = document.querySelector(".tab.active").dataset.tab;
    document.querySelectorAll(".view").forEach(v => v.classList.add("hidden"));
    document.getElementById("view-detail").classList.remove("hidden");

    document.getElementById("detail-body").innerHTML = `
    ${i.photo ? `<img src="${i.photo}" alt="">` : ""}
    <span class="badge">${esc(i.category)}</span>
    <p>${esc(i.description)}</p>
    <small>${timeText(i.createdAt)} by ${esc(i.userEmail)}</small>
    <p>Location: ${i.lat.toFixed(5)}, ${i.lng.toFixed(5)}</p>
    <p><a href="https://www.google.com/maps?q=${i.lat},${i.lng}" target="_blank">Open in Google Maps</a></p>
  `;
}

document.getElementById("back-btn").addEventListener("click", () => showTab(returnTab));

/* ---------- TABS ---------- */

function showTab(name) {
    document.querySelectorAll(".view").forEach(v => v.classList.add("hidden"));
    document.getElementById("view-" + name).classList.remove("hidden");
    document.querySelectorAll(".tab").forEach(t =>
        t.classList.toggle("active", t.dataset.tab === name)
    );
    if (name === "report") getLocation();
}

document.querySelectorAll(".tab").forEach(btn =>
    btn.addEventListener("click", () => showTab(btn.dataset.tab))
);

/* ---------- LOCATION ---------- */

let coords = null;
const locStatus = document.getElementById("location-status");
const retryBtn = document.getElementById("retry-location");

function getLocation() {
    coords = null;
    locStatus.textContent = "Getting location...";
    retryBtn.classList.add("hidden");

    navigator.geolocation.getCurrentPosition(
        (pos) => {
            coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
            locStatus.textContent =
                "Location: " + coords.lat.toFixed(5) + ", " + coords.lng.toFixed(5);
        },
        () => {
            locStatus.textContent = "Could not get location. Turn on GPS and retry.";
            retryBtn.classList.remove("hidden");
        },
        { enableHighAccuracy: true, timeout: 15000 }
    );
}

retryBtn.addEventListener("click", getLocation);

/* ---------- PHOTO ---------- */

let photoData = null;
const photoInput = document.getElementById("photo");
const preview = document.getElementById("photo-preview");

// Shrink the image so it fits inside a Firestore document (1 MB limit)
function resizeImage(file, maxSize = 800) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        const url = URL.createObjectURL(file);
        img.onload = () => {
            const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
            const canvas = document.createElement("canvas");
            canvas.width = img.width * scale;
            canvas.height = img.height * scale;
            canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
            URL.revokeObjectURL(url);
            resolve(canvas.toDataURL("image/jpeg", 0.6));
        };
        img.onerror = reject;
        img.src = url;
    });
}

photoInput.addEventListener("change", async () => {
    const file = photoInput.files[0];
    if (!file) return;
    photoData = await resizeImage(file);
    preview.src = photoData;
    preview.classList.remove("hidden");
});

/* ---------- SUBMIT REPORT ---------- */

const msg = document.getElementById("report-msg");

document.getElementById("submit-report").addEventListener("click", async () => {
    const category = document.getElementById("category").value;
    const description = document.getElementById("description").value.trim();

    msg.className = "error";
    if (!category) { msg.textContent = "Pick a category."; return; }
    if (!description) { msg.textContent = "Describe what happened."; return; }
    if (!coords) { msg.textContent = "Location is required. Retry location."; return; }

    msg.textContent = "Submitting...";
    try {
        await addDoc(collection(db, "incidents"), {
            category,
            description,
            lat: coords.lat,
            lng: coords.lng,
            photo: photoData,
            userId: auth.currentUser.uid,
            userEmail: auth.currentUser.email,
            createdAt: serverTimestamp()
        });

        msg.className = "ok";
        msg.textContent = "Incident reported.";
        document.getElementById("category").value = "";
        document.getElementById("description").value = "";
        photoInput.value = "";
        photoData = null;
        preview.classList.add("hidden");
    } catch (err) {
        msg.textContent = "Failed: " + err.message;
    }
});

/* ---------- NOTIFICATIONS ---------- */

function askNotificationPermission() {
    const n = window.cordova && cordova.plugins && cordova.plugins.notification;
    if (n) n.local.requestPermission();
}

let toastTimer;
function showToast(text) {
    const toast = document.getElementById("toast");
    toast.textContent = text;
    toast.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.add("hidden"), 4000);
}

function notifyNew(data) {
    const title = "New incident: " + data.category;
    const text = (data.description || "").slice(0, 80);

    showToast(title + " - " + text);

    const n = window.cordova && cordova.plugins && cordova.plugins.notification;
    if (n) n.local.schedule({ id: Date.now() % 100000, title, text });
}