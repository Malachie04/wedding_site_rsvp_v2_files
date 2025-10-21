/* ==========
   Config
========== */
const CONFIG = {
  COUPLE_NAMES: "Esther & Cléophas",
  // Provider d'envoi: "formspree" (simple) ou "emailjs"
  EMAIL_PROVIDER: "formspree",
  FORMSPREE: {
    FORM_ID: "VOUS_METTREZ_VOTRE_ID_ICI" // ex: "mbjvzxyz"
  },
  EMAILJS: {
    PUBLIC_KEY: "VOTRE_PUBLIC_KEY",
    SERVICE_ID: "VOTRE_SERVICE_ID",
    TEMPLATE_ID: "VOTRE_TEMPLATE_ID"
  },
  OWNER_EMAIL: "[MON_EMAIL]" // pour EmailJS (to_email)
};

/* =========================
   Récupération du nom invité
   - via ?nom=Jean-Dupont
   - ou via /Jean-Dupont
========================= */
function getInviteeName() {
  const params = new URLSearchParams(window.location.search);
  const qp = params.get("nom");
  if (qp) return decodeName(qp);

  const path = window.location.pathname.replace(/^\/+|\/+$/g, "");
  if (path) return decodeName(path.split("/").pop());

  return "";
}
function decodeName(raw) {
  try {
    const decoded = decodeURIComponent(raw);
    return decoded.replace(/[-_]+/g, " ").trim();
  } catch {
    return raw.replace(/[-_]+/g, " ").trim();
  }
}

/* ==============
   Sélecteurs
============== */
const greetingEl = document.getElementById("inviteeGreeting");
const rsvpForm = document.getElementById("rsvpForm");
const statusEl = document.getElementById("rsvpStatus");
const sendBtn = document.getElementById("rsvpSendBtn");

const fullNameInput = document.getElementById("fullName");
const emailInput = document.getElementById("email");
const attendanceSelect = document.getElementById("attendance");
const messageInput = document.getElementById("message");

/* ===== Nav toggle for mobile ===== */
const navToggle = document.getElementById("navToggle");
const mainNav = document.getElementById("mainNav");
if (navToggle && mainNav) {
  navToggle.addEventListener("click", () => {
    const isOpen = mainNav.classList.toggle("is-open");
    navToggle.setAttribute("aria-expanded", String(isOpen));
  });
}

function setGreeting(name) {
  if (name) {
    greetingEl.textContent = `Bienvenue, ${name} !`;
    fullNameInput.value = name;
  } else {
    greetingEl.textContent = "Bienvenue !";
  }
}

/* ======================
   Lightbox galerie
====================== */
const lb = document.getElementById("lightbox");
const lbImg = document.getElementById("lightboxImg");
const lbClose = document.getElementById("lightboxClose");
const lbCap = document.getElementById("lightboxCaption");

function openLightbox(src, caption){
  lbImg.src = src;
  lbCap.textContent = caption || "";
  lb.hidden = false;
  document.body.style.overflow = "hidden";
  lbClose.focus();
}
function closeLightbox(){
  lb.hidden = true;
  lbImg.src = "";
  lbCap.textContent = "";
  document.body.style.overflow = "";
}

document.querySelectorAll('[data-lightbox="gallery"]').forEach(a => {
  a.addEventListener("click", (e) => {
    e.preventDefault();
    openLightbox(a.getAttribute("href"), a.getAttribute("data-caption"));
  });
});

lbClose.addEventListener("click", closeLightbox);
lb.addEventListener("click", (e) => { if (e.target === lb) closeLightbox(); });
document.addEventListener("keydown", (e) => { if (!lb.hidden && e.key === "Escape") closeLightbox(); });

/* =====================
   Provider: Formspree
===================== */
async function sendViaFormspree(payload) {
  const formId = CONFIG.FORMSPREE.FORM_ID;
  if (!formId || formId === "VOUS_METTREZ_VOTRE_ID_ICI") {
    throw new Error("Formspree n’est pas configuré (FORM_ID manquant).");
  }
  const endpoint = `https://formspree.io/f/${formId}`;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Accept": "application/json", "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const message = body?.error || body?.errors?.[0]?.message || res.statusText;
    throw new Error(message || "Échec d’envoi Formspree");
  }
}

/* ==================
   Provider: EmailJS
================== */
function ensureEmailJsLoaded() {
  return new Promise((resolve, reject) => {
    if (window.emailjs) return resolve();
    const sdk = document.createElement("script");
    sdk.src = "https://cdn.jsdelivr.net/npm/@emailjs/browser@4/dist/email.min.js";
    sdk.async = true;
    sdk.onload = () => resolve();
    sdk.onerror = () => reject(new Error("Impossible de charger EmailJS SDK."));
    document.head.appendChild(sdk);
  });
}

async function sendViaEmailJs(payload) {
  const { PUBLIC_KEY, SERVICE_ID, TEMPLATE_ID } = CONFIG.EMAILJS;
  if (!PUBLIC_KEY || !SERVICE_ID || !TEMPLATE_ID || PUBLIC_KEY === "VOTRE_PUBLIC_KEY") {
    throw new Error("EmailJS n’est pas configuré (clés manquantes).");
  }
  await ensureEmailJsLoaded();
  emailjs.init({ publicKey: PUBLIC_KEY });

  const templateParams = {
    to_email: CONFIG.OWNER_EMAIL,
    full_name: payload.fullName,
    email: payload.email,
    attendance: payload.attendance,
    message: payload.message,
    page_url: window.location.href
  };

  const res = await emailjs.send(SERVICE_ID, TEMPLATE_ID, templateParams);
  if (res?.status !== 200) {
    throw new Error("Échec d’envoi EmailJS");
  }
}

/* ============================
   Gestion du RSVP
============================ */
if (rsvpForm) {
  rsvpForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    statusEl.textContent = "";

    const fullName = fullNameInput.value.trim();
    const email = emailInput.value.trim();
    const attendance = attendanceSelect.value;
    const message = messageInput.value.trim();

    if (!fullName || !email || !attendance) {
      statusEl.textContent = "Merci de renseigner votre nom complet, votre e-mail et votre présence.";
      return;
    }

    sendBtn.disabled = true;

    const payload = {
      fullName, email, attendance, message,
      meta: {
        url: window.location.href,
        couple: CONFIG.COUPLE_NAMES,
        sentAt: new Date().toISOString()
      }
    };

    try {
      if (CONFIG.EMAIL_PROVIDER === "formspree") {
        await sendViaFormspree(payload);
      } else if (CONFIG.EMAIL_PROVIDER === "emailjs") {
        await sendViaEmailJs(payload);
      } else {
        throw new Error("Provider e-mail inconnu.");
      }

      rsvpForm.reset();
      fullNameInput.value = fullName; // on garde le nom si la page est personnelle
      statusEl.textContent = "Merci ! Votre réponse a bien été envoyée. 💜";
    } catch (err) {
      console.error(err);
      statusEl.textContent = "Désolé, l’envoi a échoué. Réessayez plus tard.";
    } finally {
      sendBtn.disabled = false;
    }
  });
}

/* ==========
   Init
========== */
const invitee = getInviteeName();
setGreeting(invitee);
