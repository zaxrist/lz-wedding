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
  const deadline = document.querySelector("#reply-date time");
  if (deadline.dateTime) formatDeadline(deadline);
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
const rsvpService = "lz-wedding-rsvp-v5";
function formatDeadline(node) {
  node.textContent = new Intl.DateTimeFormat({ en: "en-GB", ms: "ms-MY", th: "th-TH" }[root.lang],
    { dateStyle: "long", timeZone: "UTC" }).format(new Date(node.dateTime));
}

function showSchedule(info) {
  if (info.service !== rsvpService || typeof info.open !== "boolean") return;
  const date = document.querySelector("#reply-date time");
  if (info.deadline && info.open) {
    date.dateTime = info.deadline;
    formatDeadline(date);
    date.parentElement.hidden = false;
  } else if (!info.open) {
    date.parentElement.hidden = reply.hidden = true;
    for (const id of ["reply-kicker", "reply-question", "reply-success", "review-again", "contact-help", "contact-alternative"]) {
      document.getElementById(id).hidden = true;
    }
    document.querySelector("#reply-closed").hidden = false;
  }
}
// Keep the invitation out of the URL sent to GitHub. Preserve it across section jumps.
let invite = new URLSearchParams(location.hash.slice(1)).get("invite");
try {
  if (invite !== null) sessionStorage.setItem("lz-invite", invite);
  else if (location.hash) invite = sessionStorage.getItem("lz-invite");
  else sessionStorage.removeItem("lz-invite");
} catch { /* The current page still works without storage. */ }
window.addEventListener("hashchange", () => {
  const next = new URLSearchParams(location.hash.slice(1)).get("invite");
  if (next !== null && next !== invite) location.reload();
});

const personal = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(invite);
function welcomeGuest(name) {
  const welcome = document.querySelector(".welcome");
  welcome.querySelector("bdi").textContent = name;
  document.querySelector(".cover-copy .emblem").hidden = true;
  welcome.hidden = false;
}
if (rsvpEndpoint) {
  const options = { credentials: "omit", cache: "no-store" };
  if (personal) {
    options.method = "POST";
    options.body = new URLSearchParams({ action: "welcome", invite });
  }
  fetch(rsvpEndpoint, options).then(response => response.json()).then(info => {
    if (info.service !== rsvpService || !info.ok) return;
    if (personal && info.name) welcomeGuest(info.name);
    showSchedule(info);
  }).catch(() => {}); // Allow verification to retry if the welcome request failed.
}

if (rsvpEndpoint && personal) {
  const submit = reply.querySelector('button[type="submit"]');
  const [check, send, update, busy] = submit.children;
  const error = reply.querySelector(".submit-error");
  const invalid = reply.querySelector(".verify-error");
  const saved = document.querySelector("#reply-success");
  const again = document.querySelector("#review-again");
  const review = reply.querySelector("#review-reply");
  const cancel = reply.querySelector("#cancel-edit");
  const verified = reply.querySelector("#verified");
  const digits = reply.elements.namedItem("digits");
  const plus = reply.querySelector('[value="plus-one"]');
  let previous;
  let phase = "verify";

  function render(busyNow = false) {
    const editing = phase === "submit" || phase === "update";
    review.hidden = phase !== "review";
    verified.hidden = !editing;
    reply.querySelector("#verification").hidden = phase !== "verify";
    submit.hidden = !review.hidden;
    submit.disabled = busyNow || !review.hidden;
    cancel.hidden = phase !== "update";
    cancel.disabled = busyNow;
    check.hidden = busyNow || phase !== "verify";
    send.hidden = busyNow || phase !== "submit";
    update.hidden = busyNow || phase !== "update";
    busy.hidden = !busyNow;
    digits.readOnly = busyNow || phase !== "verify";
    reply.elements.guest.disabled = reply.elements.note.disabled =
      reply.querySelector("fieldset").disabled = busyNow || !editing;
    reply.setAttribute("aria-busy", String(busyNow));
  }

  function showReview(changed = false) {
    phase = "review";
    error.hidden = true;
    review.querySelector(".reply-error").hidden = !changed;
    review.querySelector(".review-name").textContent = previous.guest;
    review.querySelector(".review-note").textContent = previous.note || "—";
    for (const choice of review.querySelectorAll("[data-choice]")) {
      choice.hidden = choice.dataset.choice !== previous.attendance;
    }
    render();
    review.querySelector(".guest-name").focus();
  }

  function finish() {
    reply.reset();
    previous = undefined;
    phase = "verify";
    review.querySelector(".review-name").textContent = "";
    review.querySelector(".review-note").textContent = "";
    reply.hidden = true;
    saved.hidden = again.hidden = false;
    saved.focus();
  }
  review.querySelector("#keep-reply").addEventListener("click", finish);
  review.querySelector("#edit-reply").addEventListener("click", () => {
    phase = "update";
    reply.elements.guest.value = previous.guest;
    reply.elements.note.value = previous.note;
    for (const radio of reply.querySelectorAll('[name="attendance"]')) {
      radio.checked = !radio.disabled && radio.value === previous.attendance;
    }
    render();
    reply.elements.guest.focus();
  });
  cancel.addEventListener("click", () => showReview());
  again.addEventListener("click", () => {
    saved.hidden = again.hidden = true;
    reply.hidden = false;
    render();
    digits.focus();
  });

  reply.addEventListener("input", () => { error.hidden = invalid.hidden = true; });
  reply.addEventListener("submit", async event => {
    event.preventDefault();
    if (submit.disabled || reply.hidden || !reply.reportValidity()) return;
    const data = new URLSearchParams(new FormData(reply));
    data.set("invite", invite);
    data.set("action", phase);
    if (phase === "update") data.set("previous", JSON.stringify(previous));
    data.set("language", root.lang);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);
    error.hidden = invalid.hidden = true;
    render(true);
    try {
      const response = await fetch(rsvpEndpoint, {
        method: "POST", body: data, signal: controller.signal, credentials: "omit"
      });
      const receipt = await response.json();
      if (!response.ok || receipt.service !== rsvpService) throw new Error();
      if (receipt.open === false) {
        showSchedule(receipt);
      } else if (receipt.ok !== true) {
        (phase === "verify" ? invalid : error).hidden = false;
      } else if (receipt.received === true) {
        finish();
      } else if (receipt.name && [1, 2].includes(receipt.seats)) {
        welcomeGuest(receipt.name);
        reply.querySelector("#verification").hidden = true;
        verified.querySelector("bdi").textContent = receipt.name;
        plus.disabled = plus.parentElement.hidden = receipt.seats === 1;
        if (receipt.previous) {
          previous = receipt.previous;
          showReview(receipt.changed);
        } else if (phase === "verify") {
          phase = "submit";
          render();
          verified.querySelector(".guest-name").focus();
        } else throw new Error();
      } else throw new Error();
    } catch {
      error.hidden = false;
    } finally {
      clearTimeout(timeout);
      render();
    }
  });
  document.querySelector("#contact-help").hidden = true;
  document.querySelector("#contact-alternative").hidden = false;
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
