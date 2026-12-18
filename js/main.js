/* ============================================================
   Portfolio interactions
   - Live status board: sparklines + rotating log lines
   - Local clock (Querétaro / CST)
   - Scroll-triggered reveals
   - Stat count-up animation
   - Mobile nav toggle
   ============================================================ */

(function () {
  "use strict";

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Local clock ---------- */
  const clockEl = document.getElementById("localClock");
  function tickClock() {
    if (!clockEl) return;
    const now = new Date().toLocaleTimeString("en-GB", {
      hour12: false,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    clockEl.textContent = now;
  }
  tickClock();
  setInterval(tickClock, 1000);

  /* ---------- Sparklines ---------- */
  // Each row gets its own signal character:
  //  - local-ai: busy GPU-like sawtooth
  //  - hci: steady load with gentle drift
  //  - monitor: spiky (alerts firing)
  //  - iot: quiet, mostly flat (idle)
  const SIGNALS = {
    "local-ai": { base: 55, amp: 30, noise: 8, spike: 0.06 },
    hci:        { base: 45, amp: 12, noise: 5, spike: 0.02 },
    monitor:    { base: 35, amp: 10, noise: 6, spike: 0.12 },
    iot:        { base: 15, amp: 6,  noise: 4, spike: 0.02 },
  };

  const sparkColors = {
    "local-ai": "#3ddc84",
    hci: "#3ddc84",
    monitor: "#3ddc84",
    iot: "#f2b544",
  };

  class Sparkline {
    constructor(canvas, key) {
      this.canvas = canvas;
      this.key = key;
      this.cfg = SIGNALS[key];
      this.color = sparkColors[key];
      this.points = [];
      this.n = 60;
      this.t = Math.random() * 100;
      this.seed();
      this.ctx = canvas.getContext("2d");
    }

    seed() {
      this.points = [];
      for (let i = 0; i < this.n; i++) this.points.push(this.nextValue());
    }

    nextValue() {
      this.t += 0.14;
      const c = this.cfg;
      let v =
        c.base +
        Math.sin(this.t) * c.amp * 0.5 +
        Math.sin(this.t * 2.7 + 1.3) * c.amp * 0.25 +
        (Math.random() - 0.5) * c.noise * 2;
      if (Math.random() < c.spike) v += c.amp * (0.8 + Math.random() * 0.9);
      return Math.max(2, Math.min(98, v));
    }

    step() {
      this.points.push(this.nextValue());
      this.points.shift();
      this.draw();
    }

    draw() {
      const { canvas, ctx, points } = this;
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth || 260;
      const h = 34;
      if (canvas.width !== w * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const stepX = w / (points.length - 1);
      const yOf = (v) => h - 3 - (v / 100) * (h - 6);

      // fill
      ctx.beginPath();
      ctx.moveTo(0, h);
      points.forEach((v, i) => ctx.lineTo(i * stepX, yOf(v)));
      ctx.lineTo(w, h);
      ctx.closePath();
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, this.color + "33");
      grad.addColorStop(1, this.color + "00");
      ctx.fillStyle = grad;
      ctx.fill();

      // line
      ctx.beginPath();
      points.forEach((v, i) => {
        const x = i * stepX;
        const y = yOf(v);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = this.color;
      ctx.lineWidth = 1.4;
      ctx.lineJoin = "round";
      ctx.stroke();

      // head dot
      const last = points[points.length - 1];
      ctx.beginPath();
      ctx.arc(w - 1, yOf(last), 2.2, 0, Math.PI * 2);
      ctx.fillStyle = this.color;
      ctx.fill();
    }
  }

  const sparks = [];
  document.querySelectorAll(".board-row").forEach((row) => {
    const canvas = row.querySelector("canvas.spark");
    const key = row.getAttribute("data-signal");
    if (canvas && key) sparks.push(new Sparkline(canvas, key));
  });

  if (!reducedMotion) {
    setInterval(() => sparks.forEach((s) => s.step()), 700);
  }
  sparks.forEach((s) => s.draw());
  window.addEventListener("resize", () => sparks.forEach((s) => s.draw()));

  /* ---------- Board meta + log ---------- */
  const boardMeta = document.getElementById("boardMeta");
  const boardLog = document.getElementById("boardLog");

  function uptimeString() {
    const days = 214; // whimsical but grounded: infra never sleeps
    return "uptime " + days + "d";
  }
  function setBoardMeta() {
    if (!boardMeta) return;
    boardMeta.textContent = uptimeString() + " · 4/4 signals";
  }
  setBoardMeta();

  const LOG_LINES = [
    "$ all systems nominal",
    "$ zabbix: 0 critical alerts (24h)",
    "$ self-healing: 3 remediations today",
    "$ local-ai: inference healthy, queue empty",
    "$ hci: replication in sync",
    "$ iot-gateway: 12 telemetry streams idle",
    "$ backup: veeam job completed 02:00",
  ];

  if (boardLog && !reducedMotion) {
    let logIdx = 0;
    let charIdx = 0;
    let deleting = false;

    function typeLog() {
      const line = LOG_LINES[logIdx];
      if (!deleting) {
        charIdx++;
        boardLog.textContent = line.slice(0, charIdx);
        if (charIdx >= line.length) {
          deleting = true;
          boardLog.classList.add("typing");
          setTimeout(typeLog, 2600); // hold, then erase
          return;
        }
        boardLog.textContent = line.slice(0, charIdx);
        setTimeout(typeLog, 42);
      } else {
        charIdx -= 2;
        if (charIdx <= 0) {
          charIdx = 0;
          deleting = false;
          logIdx = (logIdx + 1) % LOG_LINES.length;
          boardLog.classList.remove("typing");
        }
        boardLog.textContent = line.slice(0, charIdx);
        setTimeout(typeLog, 18);
      }
    }
    boardLog.classList.add("typing");
    setTimeout(typeLog, 1200);
  }

  /* ---------- Scroll reveals ---------- */
  const revealEls = document.querySelectorAll(".reveal");
  if (reducedMotion || !("IntersectionObserver" in window)) {
    revealEls.forEach((el) => el.classList.add("visible"));
  } else {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("visible");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );
    revealEls.forEach((el) => io.observe(el));
  }

  /* ---------- Stat count-up ---------- */
  const statNums = document.querySelectorAll(".stat-num");
  function animateCount(el) {
    const target = parseInt(el.getAttribute("data-count"), 10);
    if (reducedMotion) {
      el.textContent = target.toLocaleString("en-US");
      return;
    }
    const dur = 1400;
    const start = performance.now();
    function frame(now) {
      const p = Math.min((now - start) / dur, 1);
      const eased = 1 - Math.pow(1 - p, 3); // ease-out cubic
      el.textContent = Math.round(target * eased).toLocaleString("en-US");
      if (p < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  if ("IntersectionObserver" in window && !reducedMotion) {
    const statIO = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            animateCount(entry.target);
            statIO.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.6 }
    );
    statNums.forEach((el) => statIO.observe(el));
  } else {
    statNums.forEach((el) => {
      el.textContent = parseInt(el.getAttribute("data-count"), 10).toLocaleString("en-US");
    });
  }

  /* ---------- Mobile nav ---------- */
  const toggle = document.getElementById("navToggle");
  const links = document.getElementById("navLinks");
  if (toggle && links) {
    toggle.addEventListener("click", () => {
      const open = links.classList.toggle("open");
      toggle.setAttribute("aria-expanded", String(open));
    });
    links.addEventListener("click", (e) => {
      if (e.target.tagName === "A") {
        links.classList.remove("open");
        toggle.setAttribute("aria-expanded", "false");
      }
    });
  }
})();
