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
    serverTimestamp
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

onAuthStateChanged(auth, (user) => {
    if (user) {
        authScreen.classList.add("hidden");
        mainScreen.classList.remove("hidden");
    } else {
        mainScreen.classList.add("hidden");
        authScreen.classList.remove("hidden");
    }
});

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