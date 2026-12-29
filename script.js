const root = document.documentElement;
const languageGroup = document.querySelector(".language");
const languages = languageGroup.querySelectorAll("button");
const motionButton = document.querySelector("#motion");
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
const labels = {
  en: {
    language: "Choose language", pause: "Pause animation", play: "Play animation",
    close: "Close", nav: "Wedding invitation",
    greeting: "Hello! I’m writing about Lardawan and Zackris’s wedding on 19 May 2027."
  },
  ms: {
    language: "Pilih bahasa", pause: "Jeda animasi", play: "Mainkan animasi",
    close: "Tutup", nav: "Jemputan perkahwinan",
    greeting: "Salam sejahtera! Saya ingin memberikan maklum balas untuk majlis perkahwinan Lardawan dan Zackris pada 19 Mei 2027."
  },
  th: {
    language: "เลือกภาษา", pause: "หยุดภาพเคลื่อนไหว", play: "เล่นภาพเคลื่อนไหว",
    close: "ปิด", nav: "บัตรเชิญงานแต่งงาน",
    greeting: "สวัสดี ขอแจ้งเรื่องงานแต่งงานของลัดดาวัลย์และแซคคริส วันที่ 19 พฤษภาคม 2027"
  }
};

const translated = document.querySelectorAll("[data-ms]");
translated.forEach(node => { node.dataset.en = node.textContent; });

function updateMotionLabel() {
  const copy = labels[root.lang];
  const label = root.classList.contains("still") ? copy.play : copy.pause;
  motionButton.setAttribute("aria-label", label);
  motionButton.title = label;
}

function setLanguage(language) {
  const copy = labels[language];
  root.lang = language;
  languageGroup.setAttribute("aria-label", copy.language);
  languages.forEach(button => button.setAttribute("aria-pressed", String(button.lang === language)));
  translated.forEach(node => { node.textContent = node.dataset[language]; });
  document.querySelector("nav").setAttribute("aria-label", copy.nav);
  document.querySelector(".close").setAttribute("aria-label", copy.close);
  document.title = document.querySelector("h1").textContent + " · " + document.querySelector(".cover-date span:nth-of-type(2)").textContent;
  for (const contact of document.querySelectorAll(".contact")) {
    const name = contact.querySelector("h3").textContent;
    const chat = contact.querySelector(".whatsapp");
    const link = new URL(chat.href);
    link.searchParams.set("text", copy.greeting);
    chat.href = link.href;
    for (const action of contact.querySelectorAll(".actions a")) {
      action.setAttribute("aria-label", action.textContent.trim() + " · " + name);
    }
  }
  updateMotionLabel();
}

function setMotion(on) {
  root.classList.toggle("still", !on);
  root.classList.toggle("motion-on", on);
  updateMotionLabel();
}
motionButton.addEventListener("click", () => setMotion(root.classList.contains("still")));
reduced.addEventListener("change", () => setMotion(!reduced.matches));
setMotion(!reduced.matches);
const requestedLanguage = new URLSearchParams(location.search).get("lang");
setLanguage(["ms", "th"].includes(requestedLanguage) ? requestedLanguage : "en");
languages.forEach(button => button.addEventListener("click", () => {
  setLanguage(button.lang);
  if (location.protocol === "file:") return;
  const url = new URL(location.href);
  url.searchParams.set("lang", button.lang);
  history.replaceState(null, "", url);
}));
document.querySelector(".tools").hidden = false;

// The publisher fills this public web app URL after checking its health.
const rsvpEndpoint = "https://script.google.com/macros/s/AKfycbyUkiPZP-SNhG4PNKwExeh2d0wYpVIcM6vOmpiYXCBUPALBvbbKcOuhjkZLWw-bHwmY/exec";
const reply = document.querySelector("#guest-reply");
if (rsvpEndpoint) {
  const submit = reply.querySelector("button");
  const error = reply.querySelector(".reply-error");
  const saved = document.querySelector(".reply-saved");
  let submissionId;
  let pending = false;

  reply.addEventListener("input", () => {
    submissionId = undefined;
    error.hidden = true;
  });
  reply.addEventListener("submit", async event => {
    event.preventDefault();
    if (pending || reply.hidden || !reply.reportValidity()) return;
    const data = new URLSearchParams(new FormData(reply));
    // Reuse the same ID after a timeout so a retry cannot add a second row.
    submissionId ??= Array.from(crypto.getRandomValues(new Uint8Array(16)),
      byte => byte.toString(16).padStart(2, "0")).join("");
    data.set("replyId", submissionId);
    data.set("language", root.lang);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);
    function setBusy(busy) {
      pending = busy;
      for (const control of reply.elements) control.disabled = busy;
      submit.firstElementChild.hidden = busy;
      submit.lastElementChild.hidden = !busy;
      reply.setAttribute("aria-busy", String(busy));
    }
    setBusy(true);
    error.hidden = true;
    try {
      const response = await fetch(rsvpEndpoint, {
        method: "POST", body: data, signal: controller.signal, credentials: "omit"
      });
      const receipt = await response.json();
      if (!response.ok || receipt.service !== "lz-wedding-rsvp-v2" ||
          receipt.ok !== true || receipt.id !== submissionId) throw new Error("Missing receipt");
      reply.reset();
      reply.hidden = true;
      saved.hidden = false;
      saved.focus();
    } catch {
      error.hidden = false;
    } finally {
      clearTimeout(timeout);
      setBusy(false);
    }
  });
  document.querySelector("#contact-help").hidden = true;
  document.querySelector("#contact-alternative").hidden = false;
  reply.hidden = false;
} else if (location.protocol === "file:" || ["localhost", "127.0.0.1"].includes(location.hostname)) {
  // Allow a local review before the owner connects Google Sheets.
  reply.addEventListener("submit", event => event.preventDefault());
  reply.querySelector("button").hidden = true;
  reply.querySelector(".preview-note").hidden = false;
  reply.hidden = false;
}

const clock = document.querySelector(".clock");
const digits = clock.querySelectorAll("strong");
const reception = Date.parse(document.querySelector(".cover-date").dateTime);
function updateTime() {
  const seconds = Math.ceil((reception - Date.now()) / 1000);
  clock.hidden = seconds <= 0;
  if (clock.hidden) return;
  const values = [Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24,
    Math.floor(seconds / 60) % 60, seconds % 60];
  digits.forEach((digit, i) => {
    const value = String(values[i]).padStart(2, "0");
    if (digit.textContent !== value) digit.textContent = value;
  });
  window.setTimeout(updateTime, 1000);
}
updateTime();

const calendar = document.querySelector("#calendar-options");
if (calendar.showModal) {
  document.querySelector("#save").addEventListener("click", event => {
    event.preventDefault();
    calendar.showModal();
  });
  calendar.querySelector(".close").addEventListener("click", () => calendar.close());
  calendar.addEventListener("click", event => {
    if (event.target.closest("a")) calendar.close();
    if (event.target !== calendar) return;
    const rect = calendar.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) calendar.close();
  });
}

if ("IntersectionObserver" in window) {
  const reveal = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("seen");
      reveal.unobserve(entry.target);
    }
  }, { threshold: .08 });
  document.querySelectorAll(".reveal").forEach(node => reveal.observe(node));
  const sections = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const link = document.querySelector('nav a[href="#' + entry.target.id + '"]');
      if (entry.isIntersecting) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
  }, { rootMargin: "-25% 0px -55%" });
  document.querySelectorAll("#details, #venue, #rsvp").forEach(section => sections.observe(section));
}

function addPetal(container, position, wind, delay, duration) {
  const petal = document.createElement("i");
  petal.style.setProperty("--x", position + "%");
  petal.style.setProperty("--wind", wind + "vw");
  petal.style.setProperty("--size", (7 + Math.random() * 11) + "px");
  petal.style.setProperty("--delay", delay + "s");
  petal.style.setProperty("--duration", duration + "s");
  container.append(petal);
}

const petals = document.querySelector(".petals");
for (let i = 0; i < 22; i++) {
  const edge = Math.random() * 32;
  addPetal(petals, i % 2 ? edge : 100 - edge, (Math.random() - .5) * 22,
    -Math.random() * 17, 11 + Math.random() * 9);
}

document.querySelector(".open").addEventListener("click", event => {
  if (root.classList.contains("still") || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const shower = document.createElement("div");
  shower.className = "shower";
  shower.setAttribute("aria-hidden", "true");
  const button = event.currentTarget.getBoundingClientRect();
  for (let i = 0; i < 46; i++) {
    addPetal(shower, 46 + Math.random() * 8, (Math.random() - .5) * 150, Math.random() * .32, 2);
    shower.lastElementChild.style.top = (button.top + Math.random() * button.height) + "px";
  }
  document.body.append(shower);
  window.setTimeout(() => shower.remove(), 2400);
});
