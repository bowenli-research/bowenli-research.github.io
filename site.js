"use strict";
const $ = (selector, parent = document) => parent.querySelector(selector);
const $$ = selector => Array.from(document.querySelectorAll(selector));

// The navigation menu works on both the home page and the People page.
const bar = $("#mast");
const menu = $("#menu");
const nav = $("#nav");
const navLinks = $$("#nav a, .contact-btn");
if (location.protocol === "file:") {
  for (const a of $$('a[href^="./#"]')) a.href = "index.html" + a.hash;
}

function showMenu(open) {
  nav.classList.toggle("open",open);
  menu.setAttribute("aria-expanded", String(open));
  menu.setAttribute("aria-label",open ? "Close menu" : "Open menu");
}
menu.addEventListener("click", event => {
  const open = !nav.classList.contains("open");
  showMenu(open);
  if (open && event.detail === 0) navLinks[0].focus();
});
document.addEventListener("click",event => {
  if (!menu.contains(event.target)) showMenu(false);
});
document.addEventListener("keydown",e => {
  if (e.key === "Escape" && nav.classList.contains("open")) {
    showMenu(false);
    menu.focus();
  }
});
bar.addEventListener("focusout",e => {
  if (e.relatedTarget && !bar.contains(e.relatedTarget)) showMenu(false);
});
matchMedia("(min-width:811px)").addEventListener("change", () => showMenu(false));

if ($("#home")) initHome();

function initHome() {
  // Only in-page links take part in scroll tracking. People has its own URL.
  const links = navLinks.filter(link => link.hash);
  const sections = links.map(link => $(link.hash));
  function highlight() {
    const y = bar.offsetHeight + Math.min(innerHeight * .23,175);
    let idx = 0;
    sections.forEach((section,index) => {
      if (section.getBoundingClientRect().top <= y) idx = index;
    });
    if (scrollY + innerHeight >= document.documentElement.scrollHeight - 3) {
      const about = sections[sections.length - 2];
      // On tall screens the last two targets can share a scroll position.
      idx = location.hash === "#about" && about.getBoundingClientRect().top >= bar.offsetHeight - 4
        ? sections.length - 2 : sections.length - 1;
    }
    links.forEach((a,i) => {
      if (i === idx) a.setAttribute("aria-current","location");
      else a.removeAttribute("aria-current");
    });
  }
  let ticking = false;
  function sync() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { highlight(); ticking = false; });
  }
  addEventListener("scroll",sync,{passive:true});
  addEventListener("resize",sync);
  document.addEventListener("toggle",sync,true);
  addEventListener("pageshow",sync);
  addEventListener("hashchange",sync);

  // Topic details are local so they also work when the site is opened offline.
  const dialog = $("#topic");
  const topicScroll = $(".topic-scroll");
  let activeTopic;
  for (const btn of $$("[data-panel]")) {
    btn.addEventListener("click",() => {
      const key = btn.dataset.panel;
      activeTopic = key;
      $("#topic-title").textContent = btn.textContent.trim();
      $("#topic-content").replaceChildren(document.getElementById(key).content.cloneNode(true));
      $("#topic-art").className = "art " + key;
      dialog.showModal();
      topicScroll.scrollTop = 0;
    });
  }
  $(".dismiss").addEventListener("click",() => dialog.close());
  dialog.addEventListener("click",e => {
    if (e.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) dialog.close();
  });

  // The article markup is the source of truth for both print and screen.
  const papers = $$(".paper");
  const scopes = $$("[data-scope]");
  const search = $("#find");
  const subject = $("#subject");
  const year = $("#year");
  const names = $("#full-names");
  const reset = $("#reset");
  const flip = $("#switch-bottom");
  const normalize = value => value.normalize("NFKD").replace(/[\u0300-\u036f]/g,"")
    .toLowerCase().replace(/[–‐‑−—]/g,"-").replace(/\s+/g," ").trim();
  const index = papers.map(row => {
    const time = $("time",row);
    const full = $(".complete",row).textContent;
    const visible = normalize(row.textContent.replace(full,""));
    const context = normalize((time.dataset.keywords || "") + " " + $("a",row).href);
    return {
      date: time.dateTime, topics: (time.dataset.topics || "").split(" "),
      visible: visible + " " + context,
      text: visible + " " + context + " " + normalize(full)
    };
  });
  for (const date of [...new Set(index.map(entry => entry.date))].sort().reverse()) {
    year.add(new Option(date,date));
  }
  let scope = "featured";
  function render() {
    const full = scope === "all";
    for (const btn of scopes) btn.setAttribute("aria-pressed",String(btn.dataset.scope === scope));
    $(".searchbar").hidden = !full;
    const words = normalize(search.value).split(" ").filter(Boolean);
    reset.hidden = !(words.length || subject.value || year.value);
    let count = 0;
    papers.forEach((row,i) => {
      const entry = index[i];
      // A standalone year refers to the publication date, even if a DOI contains another year.
      const matches = (!year.value || year.value === entry.date)
        && (!subject.value || entry.topics.includes(subject.value))
        && words.every(word => /^(?:19|20)\d{2}$/.test(word)
            ? entry.date === word : entry.text.includes(word));
      row.hidden = full ? !matches : !row.classList.contains("featured");
      const showMatch = words.some(word => !entry.visible.includes(word));
      row.classList.toggle("expanded",full && (names.checked || showMatch));
      if (!row.hidden) ++count;
    });
    $("#result").value = count + (count === 1 ? " publication" : " publications");
    $("#empty").hidden = !!count;
    flip.textContent = full ? "Show selected publications" : "View all " + papers.length + " publications";
    sync();
  }
  function changeScope(value, topic = "") {
    scope = value;
    search.value = "";
    subject.value = topic;
    year.value = "";
    render();
  }
  for (const btn of scopes) btn.addEventListener("click",() => changeScope(btn.dataset.scope));
  function goToPapers(target) {
    if (location.hash !== "#publications") location.hash = "publications";
    else $("#publications").scrollIntoView({block:"start"});
    target.focus({preventScroll:true});
  }
  $("#related").addEventListener("click", () => {
    dialog.close();
    changeScope("all",activeTopic);
    goToPapers(subject);
  });
  flip.addEventListener("click",() => {
    changeScope(scope === "featured" ? "all" : "featured");
    goToPapers(scope === "all" ? scopes[1] : scopes[0]);
  });
  for (const control of [year,subject,names]) control.addEventListener("change",render);
  search.addEventListener("input",render);
  for (const btn of [reset,$("#clear")]) btn.addEventListener("click",() => {
    changeScope("all");
    search.focus();
  });
  $("#all-count").textContent = "(" + papers.length + ")";
  $(".switch").hidden = false;
  flip.hidden = false;
  render();

  const emailBtn = $("#copy-email");
  const email = $(".email a");
  let timer;
  emailBtn.hidden = false;
  emailBtn.addEventListener("click",async () => {
    try {
      await navigator.clipboard.writeText(email.textContent);
      $("#feedback").textContent = "Copied";
    } catch {
      const range = document.createRange();
      range.selectNodeContents(email);
      const selected = window.getSelection();
      selected.removeAllRanges();
      selected.addRange(range);
      $("#feedback").textContent = "Email selected for copying";
    }
    clearTimeout(timer);
    timer = setTimeout(() => { $("#feedback").textContent = ""; },2400);
  });
}
