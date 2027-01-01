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
const rsvpService = "lz-wedding-rsvp-v8";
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

async function sendReply(data) {
  // Replay only a lost response, with the original ID and identical form fields.
  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);
    try {
      const response = await fetch(rsvpEndpoint, {
        method: "POST", signal: controller.signal, body: data, credentials: "omit"
      });
      if (!response.ok) throw new Error("RSVP request failed");
      return await response.json();
    } catch (failure) {
      if (attempt) throw failure;
    } finally {
      clearTimeout(timeout);
    }
  }
}

if (rsvpEndpoint) {
  fetch(rsvpEndpoint, { credentials: "omit", cache: "no-store" })
    .then(response => response.json()).then(showSchedule).catch(() => {}); // Each submission also checks the deadline.
  const submit = reply.querySelector('button[type="submit"]');
  const error = reply.querySelector(".submit-error");
  const saved = document.querySelector("#reply-success");
  const again = document.querySelector("#review-again");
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
  const identity = reply.querySelector("#identity");
  const plans = reply.querySelector("#plans");
  const existing = reply.querySelector("#existing");
  const back = reply.querySelector("#back");
  const answers = reply.querySelector("fieldset");
  const seatMessage = reply.querySelector("#seat-message");
  const issues = reply.querySelectorAll("[data-issue]");
  const guest = reply.elements.guest;
  const note = reply.elements.note;
  const clearNote = reply.elements.clearNote;
  let stage = "lookup";
  let previous;
  let replyId;
  let pending = false;

  function clearErrors() {
    error.hidden = phoneError.hidden = true;
    for (const item of issues) item.hidden = true;
  }

  function render() {
    const reviewing = stage === "review";
    const editing = stage === "update";
    const choosing = editing || stage === "submit";
    const hasNote = editing && previous.hasNote;
    identity.hidden = reviewing;
    existing.hidden = !reviewing;
    plans.hidden = !choosing;
    answers.disabled = pending || !choosing;
    note.disabled = pending || !choosing || (hasNote && clearNote.checked);
    clearNote.disabled = pending || !hasNote || Boolean(note.value.trim());
    reply.querySelector("#old-note").hidden = !hasNote;
    reply.querySelector("#lookup-hint").hidden = stage !== "lookup";
    guest.readOnly = phoneInput.readOnly = pending || stage === "submit";
    country.disabled = pending || stage === "submit";
    submit.hidden = reviewing;
    submit.disabled = pending || reviewing;
    back.hidden = stage === "lookup";
    back.disabled = pending;
    reply.setAttribute("aria-busy", String(pending));
    for (const label of submit.children) label.hidden = label.dataset.stage !== (pending ? "busy" : stage);
    for (const item of seatMessage.children) item.hidden = item.dataset.choice !== reply.elements.attendance.value;
  }

  function transition(next) {
    stage = next;
    replyId = undefined;
    clearErrors();
    render();
  }

  function review() {
    guest.value = previous.guest;
    phoneInput.value = previous.phone;
    country.value = ["60", "66"].find(code => previous.phone.startsWith("+" + code)) || "";
    phoneHint();
    reply.querySelector("#existing-name").textContent = previous.guest;
    for (const item of existing.querySelectorAll("[data-answer]")) {
      item.hidden = item.dataset.answer !== previous.attendance;
    }
    transition("review");
    existing.querySelector("h3").focus();
  }

  function finish(choice) {
    for (const item of saved.querySelectorAll("[data-choice]")) item.hidden = item.dataset.choice !== choice;
    reply.reset();
    previous = undefined;
    reply.hidden = true;
    saved.hidden = again.hidden = false;
    saved.focus();
  }

  again.addEventListener("click", () => {
    saved.hidden = again.hidden = true;
    reply.hidden = false;
    phoneHint();
    transition("lookup");
    guest.focus();
  });
  reply.querySelector("#edit").addEventListener("click", () => {
    reply.elements.attendance.value = previous.attendance;
    note.value = "";
    clearNote.checked = false;
    transition("update");
    guest.focus();
  });
  reply.querySelector("#keep").addEventListener("click", () => finish(previous.attendance));
  back.addEventListener("click", () => {
    if (stage === "update") return review();
    previous = undefined;
    note.value = "";
    clearNote.checked = false;
    for (const radio of reply.elements.attendance) radio.checked = false;
    transition("lookup");
    guest.focus();
  });
  reply.addEventListener("input", () => {
    clearErrors();
    replyId = undefined;
    render();
  });
  reply.addEventListener("change", render);
  render();

  reply.addEventListener("submit", async event => {
    event.preventDefault();
    if (pending || stage === "review" || reply.hidden || !reply.reportValidity()) return;
    if (!checkPhone()) return phoneInput.focus();
    const data = new URLSearchParams(new FormData(reply));
    data.set("phone", contactNumber());
    data.set("action", stage);
    data.set("language", root.lang);
    if (stage !== "lookup") {
      replyId ??= Array.from(crypto.getRandomValues(new Uint8Array(16)),
        byte => byte.toString(16).padStart(2, "0")).join("");
      data.set("replyId", replyId);
    }
    if (stage === "update") {
      data.set("originalGuest", previous.guest);
      data.set("originalPhone", previous.phone);
      data.set("revision", previous.revision);
    }
    pending = true;
    clearErrors();
    render();
    try {
      const receipt = await sendReply(data);
      if (receipt.service !== rsvpService) throw new Error("Unexpected RSVP version");
      if (receipt.open === false) return showSchedule(receipt);
      if (!receipt.ok) {
        const issue = Array.from(issues).find(item => item.dataset.issue === receipt.issue);
        if (issue) { issue.hidden = false; return; }
        throw new Error("RSVP unconfirmed");
      }
      if (receipt.existing === true) {
        previous = { ...receipt, guest: guest.value.trim(), phone: data.get("phone") };
        review();
      } else if (stage === "lookup" && receipt.existing === false) {
        transition("submit");
        answers.querySelector("legend").setAttribute("tabindex", "-1");
        answers.querySelector("legend").focus();
      } else if (stage !== "lookup" && receipt.received === true) {
        finish(data.get("attendance"));
      } else throw new Error("Missing receipt");
    } catch {
      if (stage === "lookup") reply.querySelector('[data-issue="lookup"]').hidden = false;
      else error.hidden = false;
    } finally {
      pending = false;
      render();
    }
  });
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

const garden = document.querySelector(".landscape");
for (let i = 0; i < 12; i++) {
  const light = document.createElement("i");
  light.className = "firefly";
  const edge = 5 + Math.random() * 26;
  light.style.left = (i % 2 ? edge : 100 - edge) + "%";
  light.style.top = (32 + Math.random() * 58) + "%";
  light.style.animationDelay = -i * 2.37 + "s";
  light.style.animationDuration = (8 + Math.random() * 6) + "s";
  garden.append(light);
}

const petals = document.querySelector(".petals");
for (let i = 0; i < 22; i++) {
  const edge = Math.random() * 32;
  addPetal(petals, i % 2 ? edge : 100 - edge, (Math.random() - .5) * 22,
    -Math.random() * 17, 11 + Math.random() * 9);
}

document.querySelector(".open").addEventListener("click", async event => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.defaultPrevented) return;
  const link = event.currentTarget;
  if (!root.classList.contains("still")) scatterPetals(link);

  const android = /Android/i.test(navigator.userAgent);
  if (!android || !document.fullscreenEnabled || document.fullscreenElement || !root.requestFullscreen) return;

  // Wait for the cover to resize before resolving the invitation's scroll position.
  event.preventDefault();
  try {
    await root.requestFullscreen({ navigationUI: "hide" });
  } catch {
    // Embedded browsers may decline full screen. The invitation still opens.
  }
  window.location.hash = link.hash;
});

function scatterPetals(link) {
  const shower = document.createElement("div");
  shower.className = "shower";
  shower.setAttribute("aria-hidden", "true");
  const button = link.getBoundingClientRect();
  for (let i = 0; i < 46; i++) {
    addPetal(shower, 46 + Math.random() * 8, (Math.random() - .5) * 150, Math.random() * .32, 2);
    shower.lastElementChild.style.top = (button.top + Math.random() * button.height) + "px";
  }
  document.body.append(shower);
  window.setTimeout(() => shower.remove(), 2400);
}
