const root = document.documentElement;
const languageGroup = document.querySelector(".language");
const languages = languageGroup.querySelectorAll("button");
const motionButton = document.querySelector("#motion");
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
const labels = {
  en: {
    language: "Choose language", pause: "Pause animation", play: "Play animation",
    close: "Close", nav: "Wedding invitation"
  },
  ms: {
    language: "Pilih bahasa", pause: "Jeda animasi", play: "Mainkan animasi",
    close: "Tutup", nav: "Jemputan perkahwinan"
  },
  th: {
    language: "เลือกภาษา", pause: "หยุดภาพเคลื่อนไหว", play: "เล่นภาพเคลื่อนไหว",
    close: "ปิด", nav: "บัตรเชิญงานแต่งงาน"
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
const rsvpService = "lz-wedding-rsvp-v7";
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
  } else {
    date.parentElement.hidden = true;
    reply.hidden = true;
    document.querySelector("#reply-kicker").hidden = true;
    document.querySelector("#reply-question").hidden = true;
    document.querySelector("#reply-closed").hidden = false;
  }
}
function validPhone(value) {
  if (!/^\+[1-9]\d{7,14}$/.test(value)) return false;
  if (value.startsWith("+60")) return /^\+60(?:1\d{8,9}|[3-9]\d{7,8})$/.test(value);
  if (value.startsWith("+66")) return /^\+66(?:[689]\d{8}|[23457]\d{7})$/.test(value);
  return true;
}

if (rsvpEndpoint) {
  fetch(rsvpEndpoint, { credentials: "omit", cache: "no-store" })
    .then(response => response.json()).then(showSchedule).catch(() => {}); // Each submission also checks the deadline.
  const submit = reply.querySelector('button[type="submit"]');
  const buttonText = submit.firstElementChild;
  const busyText = submit.lastElementChild;
  const error = reply.querySelector(".submit-error");
  const saved = document.querySelector("#reply-success");
  reply.hidden = false;
  const phoneError = reply.querySelector(".phone-error");
  const phoneInput = reply.elements.phone;
  const country = document.querySelector("#country");
  function contactNumber() {
    let raw = phoneInput.value.trim().replace(/[๐-๙]/g, d => String(d.charCodeAt(0) - 3664));
    raw = raw.replace(/[\s().-]/g, "").replace(/^00/, "+");
    if (!/^\+?\d+$/.test(raw)) return "";
    if (raw.startsWith("+")) return raw.replace(/^(\+(?:60|66))0/, "$1");
    const code = country.value;
    if (!code) return "";
    if (raw.startsWith(code) && raw.length >= 11) return "+" + raw;
    return "+" + code + raw.replace(/^0/, "");
  }
  function phoneHint() {
    phoneInput.placeholder = { "60": "012 345 6789", "66": "081 234 5678", "": "+65 8123 4567" }[country.value];
  }
  function checkPhone() {
    const valid = validPhone(contactNumber());
    phoneInput.setAttribute("aria-invalid", String(!valid));
    phoneError.hidden = valid;
    return valid;
  }
  phoneHint();
  country.addEventListener("change", () => {
    phoneHint();
    if (phoneInput.value) checkPhone();
  });
  phoneInput.addEventListener("input", () => {
    phoneInput.removeAttribute("aria-invalid");
    const number = contactNumber();
    if (/^\s*(?:\+|00)/.test(phoneInput.value) && number.length >= 3) {
      country.value = ["60", "66"].find(code => number.startsWith("+" + code)) || "";
      phoneHint();
    }
  });
  phoneInput.addEventListener("blur", () => { if (phoneInput.value) checkPhone(); });
  let replyId;
  const seatMessage = document.querySelector("#seat-message");
  function showSeats() {
    const choice = reply.elements.attendance.value;
    for (const item of seatMessage.children) item.hidden = item.dataset.choice !== choice;
  }
  reply.addEventListener("change", showSeats);
  window.addEventListener("pageshow", showSeats);
  showSeats();
  reply.addEventListener("input", () => {
    error.hidden = true;
    if (document.activeElement === phoneInput) phoneError.hidden = true;
    replyId = undefined;
  });
  reply.addEventListener("submit", async event => {
    event.preventDefault();
    if (submit.disabled || !reply.reportValidity()) return;
    const data = new URLSearchParams(new FormData(reply));
    if (!checkPhone()) {
      phoneInput.focus();
      return;
    }
    data.set("phone", contactNumber());
    replyId ??= Array.from(crypto.getRandomValues(new Uint8Array(16)),
      byte => byte.toString(16).padStart(2, "0")).join("");
    data.set("replyId", replyId);
    data.set("action", "submit");
    data.set("language", root.lang);
    const controls = Array.from(reply.elements).filter(control => !control.disabled);
    controls.forEach(control => { control.disabled = true; });
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);
    buttonText.hidden = true;
    busyText.hidden = false;
    error.hidden = true;
    try {
      const response = await fetch(rsvpEndpoint, { method: "POST", signal: controller.signal, body: data, credentials: "omit" });
      const receipt = await response.json();
      if (!response.ok || receipt.service !== rsvpService || receipt.open === false) {
        if (receipt.service === rsvpService && receipt.open === false) return showSchedule(receipt);
        throw new Error();
      }
      if (!receipt.ok || receipt.received !== true) throw new Error();
      for (const item of saved.children) item.hidden = item.dataset.choice !== data.get("attendance");
      reply.reset();
      reply.hidden = true;
      saved.hidden = false;
      saved.focus();
    } catch {
      error.hidden = false;
    } finally {
      clearTimeout(timeout);
      controls.forEach(control => { control.disabled = false; });
      showSeats();
      buttonText.hidden = false;
      busyText.hidden = true;
    }
  });
} else {
  reply.hidden = true;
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
