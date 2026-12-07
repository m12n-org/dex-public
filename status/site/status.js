// DexCode's status page: reads status.json and history.json from this same site, which the Status workflow writes
// every few minutes (probe.mjs), and draws them. No library, and nothing from anywhere else. Every value from those
// files is set as text and never as markup, and a value the page does not know is shown as "Not known".
(function () {
  "use strict";

  const STALE_MINUTES = 30;
  const DAYS = 30;
  const WORDS = { up: "Working", degraded: "Degraded", down: "Down", unknown: "Not known" };
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function element(tag, className, text) {
    const made = document.createElement(tag);
    if (className) made.className = className;
    if (text !== undefined) made.textContent = text;
    return made;
  }

  function stateOf(value) {
    return Object.prototype.hasOwnProperty.call(WORDS, value) ? value : "unknown";
  }

  function text(value) {
    return typeof value === "string" ? value : "";
  }

  function two(number) {
    return number < 10 ? "0" + number : String(number);
  }

  /** A time as "13:05 UTC, 7 Dec 2026", or "an unknown time". */
  function when(iso) {
    const date = new Date(iso);
    if (isNaN(date.getTime())) return "an unknown time";
    return two(date.getUTCHours()) + ":" + two(date.getUTCMinutes()) + " UTC, " + date.getUTCDate() + " " +
      MONTHS[date.getUTCMonth()] + " " + date.getUTCFullYear();
  }

  function ago(minutes) {
    if (minutes < 1) return "less than a minute ago";
    if (minutes < 120) return minutes + (minutes === 1 ? " minute ago" : " minutes ago");
    const hours = Math.floor(minutes / 60);
    if (hours < 48) return hours + " hours ago";
    return Math.floor(hours / 24) + " days ago";
  }

  function names(probes) {
    return probes.map(function (probe) { return text(probe.name); }).join(", ");
  }

  function drawSummary(probes) {
    const down = probes.filter(function (probe) { return stateOf(probe.state) === "down"; });
    const degraded = probes.filter(function (probe) { return stateOf(probe.state) === "degraded"; });
    const working = probes.filter(function (probe) { return stateOf(probe.state) === "up"; });
    const said = [];
    if (down.length) said.push("Down: " + names(down) + ".");
    if (degraded.length) said.push("Degraded: " + names(degraded) + ".");
    if (!said.length) said.push(working.length === probes.length ? "Everything checked is working." : "Nothing checked is down.");
    document.getElementById("summary").textContent = said.join(" ");
  }

  function drawChecked(checkedAt) {
    const line = document.getElementById("checked");
    const minutes = Math.floor((Date.now() - new Date(checkedAt).getTime()) / 60000);
    if (isNaN(minutes)) {
      line.textContent = "When the last check ran is not known.";
      return;
    }
    if (minutes > STALE_MINUTES) {
      line.className = "checked stale";
      line.textContent = "The last check was " + ago(minutes) + ", at " + when(checkedAt) +
        ". The checks have stopped or are late, so this may be out of date.";
      return;
    }
    line.textContent = "Last checked " + ago(Math.max(minutes, 0)) + ", at " + when(checkedAt) + ".";
  }

  function drawProbes(probes) {
    const list = document.getElementById("probes");
    list.textContent = "";
    probes.forEach(function (probe) {
      const state = stateOf(probe.state);
      const item = element("li", "probe");
      const head = element("p", "probe-head");
      head.appendChild(element("span", "", text(probe.name)));
      head.appendChild(element("span", "state state-" + state, WORDS[state]));
      item.appendChild(head);
      if (text(probe.note)) item.appendChild(element("p", "note", text(probe.note)));
      if (text(probe.since)) item.appendChild(element("p", "since", WORDS[state] + " since " + when(probe.since) + "."));
      list.appendChild(item);
    });
  }

  /** The worst a day's checks found: down, then degraded, then working; "none" with no check that said. */
  function worst(counts) {
    if (!counts || typeof counts !== "object") return "none";
    if (counts.down > 0) return "down";
    if (counts.degraded > 0) return "degraded";
    if (counts.up > 0) return "up";
    return "none";
  }

  function count(counts, state) {
    const value = counts && counts[state];
    return typeof value === "number" && value > 0 ? value : 0;
  }

  function dayWords(date, counts) {
    const checks = count(counts, "up") + count(counts, "degraded") + count(counts, "down") + count(counts, "unknown");
    const day = when(date + "T00:00:00Z").replace(/^00:00 UTC, /, "");
    if (!checks) return day + ": no checks.";
    const parts = [];
    ["down", "degraded", "up", "unknown"].forEach(function (state) {
      if (count(counts, state)) parts.push(count(counts, state) + " " + WORDS[state].toLowerCase());
    });
    return day + ": " + checks + (checks === 1 ? " check, " : " checks, ") + parts.join(", ") + ".";
  }

  /** The share of the window's checks that found the probe working, held down so that 99.96% never reads 100%. */
  function share(byDate, id) {
    let working = 0;
    let answered = 0;
    Object.keys(byDate).forEach(function (date) {
      const counts = byDate[date][id];
      working += count(counts, "up");
      answered += count(counts, "up") + count(counts, "degraded") + count(counts, "down");
    });
    if (!answered) return "No checks yet";
    if (working === answered) return "Working at every check";
    return "Working at " + Math.floor((working / answered) * 1000) / 10 + "% of checks";
  }

  function drawHistory(probes, history) {
    const holder = document.getElementById("history");
    holder.textContent = "";
    const byDate = {};
    (history && Array.isArray(history.days) ? history.days : []).forEach(function (day) {
      if (day && typeof day.date === "string" && day.probes && typeof day.probes === "object") byDate[day.date] = day.probes;
    });
    const today = Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate());
    const dates = [];
    for (let back = DAYS - 1; back >= 0; back -= 1) dates.push(new Date(today - back * 86400000).toISOString().slice(0, 10));
    probes.forEach(function (probe) {
      const id = text(probe.id);
      const row = element("div", "row");
      const head = element("p", "row-head");
      head.appendChild(element("span", "", text(probe.name)));
      head.appendChild(element("span", "note", share(byDate, id)));
      row.appendChild(head);
      const days = element("ol", "days");
      days.setAttribute("aria-label", text(probe.name) + ", the last " + DAYS + " days");
      dates.forEach(function (date) {
        const counts = byDate[date] ? byDate[date][id] : null;
        const words = dayWords(date, counts);
        const day = element("li", "day day-" + worst(counts));
        day.title = words;
        day.appendChild(element("span", "visually-hidden", words));
        days.appendChild(day);
      });
      row.appendChild(days);
      holder.appendChild(row);
    });
  }

  function read(name) {
    return fetch(name, { cache: "no-store" }).then(function (response) {
      if (!response.ok) throw new Error(name + " answered " + response.status);
      return response.json();
    });
  }

  Promise.all([read("status.json"), read("history.json")]).then(function (files) {
    const status = files[0];
    const probes = status && Array.isArray(status.probes) ? status.probes.filter(function (probe) { return probe && typeof probe === "object"; }) : [];
    if (!probes.length) throw new Error("status.json names no check");
    drawSummary(probes);
    drawChecked(status.checked_at);
    drawProbes(probes);
    drawHistory(probes, files[1]);
  }).catch(function () {
    document.getElementById("summary").textContent = "The latest checks could not be read. Try again in a few minutes.";
  });
})();
