(function() {
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) document.querySelector(".holiday").classList.add("anim");
  {
    for (const b of document.querySelectorAll("[data-play]")) {
      const video = b.previousElementSibling;
      b.addEventListener("click", () => {
        b.hidden = true;
        video.controls = true;
        video.focus();
        document.querySelectorAll(".clip video").forEach((v) => v !== video && v.pause());
        video.play().catch(() => {
        });
      });
      video.addEventListener("ended", () => {
        video.controls = false;
        video.load();
        b.hidden = false;
      });
    }
    for (const a of document.querySelectorAll("[data-lang-link]")) {
      a.addEventListener("click", () => {
        a.hash = location.hash;
      });
    }
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    for (const link of document.querySelectorAll("[data-open-letter]")) {
      const stage = link.closest("section").querySelector("[data-letter]");
      link.addEventListener("click", (e) => {
        if (still.matches || !stage.hidden) return;
        e.preventDefault();
        const card = document.querySelector(link.hash);
        const wide = matchMedia("(min-width: 960px)").matches;
        const target = wide ? card.querySelector(".signup") : card;
        stage.hidden = false;
        setTimeout(() => stage.classList.add("is-open"), 380);
        setTimeout(() => target.scrollIntoView({ behavior: "instant", block: "start" }), 450);
        let closed = false;
        const close = () => {
          if (closed) return;
          closed = true;
          target.scrollIntoView({ behavior: "instant", block: "start" });
          stage.classList.add("out");
          setTimeout(() => {
            stage.hidden = true;
            stage.classList.remove("out", "is-open");
            if (wide) target.querySelector('[name="name"]')?.focus({ preventScroll: true });
          }, 460);
        };
        stage.addEventListener("click", close, { once: true });
        setTimeout(close, 2100);
      });
    }
    const root = document.querySelector(".holiday[data-ends-at]");
    if (root && Date.now() > Date.parse(root.dataset.endsAt)) {
      root.querySelectorAll("[data-live]").forEach((el) => el.hidden = true);
      root.querySelectorAll("[data-ended]").forEach((el) => el.hidden = false);
    }
  }
  {
    let formatUsPhone2 = function(raw) {
      let d = raw.replace(/\D/g, "");
      if (d.length === 11 && d.startsWith("1")) d = d.slice(1);
      if (d.length > 10) return raw;
      if (d.length === 0) return "";
      if (d.length <= 3) return `(${d}`;
      if (d.length <= 6) return `(${d.slice(0, 3)}) ${d.slice(3)}`;
      return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
    };
    var formatUsPhone = formatUsPhone2;
    const page = document.querySelector(".holiday");
    const found = document.querySelector("[data-captcha]"), box = found?.dataset.key ? found : null, w = window;
    let token = "", widget = null;
    const kind = box?.dataset.captcha;
    const api = () => kind === "turnstile" ? w.turnstile : w.grecaptcha;
    if (box) {
      const f = box.closest("form");
      let asked = false;
      const load = () => {
        if (asked) return;
        asked = true;
        box.hidden = false;
        w.holidayCaptcha = () => {
          widget = api().render(box, { sitekey: box.dataset.key, callback: (t) => {
            token = t;
            f.querySelector("[data-form-error]").hidden = true;
          }, "expired-callback": () => {
            token = "";
          }, "error-callback": () => {
            token = "";
          } });
        };
        const s = document.createElement("script");
        s.async = true;
        s.src = (kind === "turnstile" ? "https://challenges.cloudflare.com/turnstile/v0/api.js" : "https://www.google.com/recaptcha/api.js") + "?render=explicit&onload=holidayCaptcha&hl=" + page.lang;
        document.head.appendChild(s);
      };
      f.addEventListener("focusin", (e) => {
        if (e.target.matches("input")) load();
      });
      f.addEventListener("submit", load, { capture: true });
    }
    const actions = { contact: async (fd) => {
      const msg = document.querySelector("[data-form-error]");
      msg.dataset.def ??= msg.textContent;
      msg.textContent = msg.dataset.def;
      if (box && !token) {
        msg.textContent = box.dataset.missing;
        return { data: null, error: true };
      }
      const r = await fetch(page.dataset.endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
        name: fd.get("name"),
        phone: fd.get("phone"),
        consent: fd.get("consent") === "true",
        smsConsent: fd.get("smsConsent") === "true",
        campaign: fd.get("campaign"),
        company: fd.get("company") || "",
        language: page.lang,
        captcha: token
      }) });
      const d = await r.json().catch(() => null);
      if (box) {
        token = "";
        try {
          api().reset(widget);
        } catch {
        }
      }
      return { data: { ok: r.ok && d?.ok === true }, error: null };
    } };
    for (const root of document.querySelectorAll("[data-holiday-form]")) {
      const form = root.querySelector("form");
      const ok = root.querySelector("[data-ok]");
      const formError = form.querySelector("[data-form-error]");
      const button = form.querySelector("button");
      const field = (n) => form.querySelector(`[name="${n}"]`);
      const valid = {
        name: () => field("name").value.trim().length >= 2,
        phone: () => field("phone").value.replace(/\D/g, "").length >= 10,
        consent: () => field("consent").checked
      };
      const check = (n) => {
        const good = valid[n]();
        field(n).setAttribute("aria-invalid", String(!good));
        form.querySelector(`[data-error="${n}"]`).hidden = good;
        return good;
      };
      field("phone").addEventListener("input", (e) => {
        const el = e.currentTarget;
        el.value = formatUsPhone2(el.value);
      });
      for (const n of Object.keys(valid)) {
        field(n).addEventListener("input", () => {
          if (field(n).getAttribute("aria-invalid") === "true") check(n);
        });
      }
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (button.disabled) return;
        const bad = Object.keys(valid).filter((n) => !check(n));
        if (bad.length) return field(bad[0]).focus();
        const text = button.querySelector("[data-label]");
        const label = text.textContent;
        button.disabled = true;
        text.textContent = form.dataset.sending;
        formError.hidden = true;
        let sent = false;
        try {
          const { data, error } = await actions.contact(new FormData(form));
          sent = !error && Boolean(data?.ok);
        } catch {
        }
        button.disabled = false;
        text.textContent = label;
        if (!sent) {
          formError.hidden = false;
          return;
        }
        form.hidden = true;
        ok.classList.add("is-open");
        ok.hidden = false;
        setTimeout(() => ok.classList.remove("is-open"), 500);
        ok.focus();
        const gtag = window.gtag;
        if (typeof gtag === "function") gtag("event", "generate_lead", { form: field("campaign").value });
      });
    }
  }
  (() => {
    const show = new IntersectionObserver((seen) => {
      for (const e of seen) {
        if (!e.isIntersecting && e.boundingClientRect.top > 0) continue;
        e.target.classList.add("on");
        show.unobserve(e.target);
        const host = e.target.querySelector(":scope > .env-host");
        if (host) {
          setTimeout(() => host.classList.add("is-open"), 1300);
          setTimeout(() => host.classList.remove("is-open"), 3200);
        }
      }
    }, { rootMargin: "0px 0px -7% 0px" });
    document.querySelectorAll(".holiday.anim [data-in]").forEach((el) => show.observe(el));
  })();
})();
