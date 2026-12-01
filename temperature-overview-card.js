// Temperature Overview Card
// Every room's temperature and humidity in one card: tiles in wide columns,
// a compact list on phones, 24-hour lines, change per hour and hot alerts.
const TOC_VERSION = "1.1.0";
console.info(`%c TEMPERATURE-OVERVIEW-CARD %c v${TOC_VERSION} `, "color:#fff;background:#f26b2a;font-weight:bold", "color:#f26b2a;background:#fff;font-weight:bold");

const TOC_BANDS = [[16, "#3d7fd9"], [20, "#5fb7c9"], [25, "#2e9d5b"], [28, "#f0a400"], [32, "#f26b2a"], [Infinity, "#e5533d"]];
const tocColour = (t) => (t === null ? "#9aa2ab" : TOC_BANDS.find(([lim]) => t < lim)[1]);

class TemperatureOverviewCard extends HTMLElement {
  static getConfigElement() { return document.createElement("temperature-overview-card-editor"); }
  static getStubConfig(hass) {
    const ids = Object.keys((hass && hass.states) || {});
    const rooms = ids.filter(id => id.startsWith("sensor.") && hass.states[id].attributes.device_class === "temperature").slice(0, 6)
      .map(id => ({ temperature: id }));
    return { type: "custom:temperature-overview-card", title: "Temperatures", rooms };
  }

  setConfig(config) {
    if (!Array.isArray(config.rooms) || !config.rooms.length) throw new Error("temperature-overview-card: add at least one room");
    const norm = JSON.stringify({ ...config, type: undefined });
    if (norm === this._norm) return;
    this._norm = norm;
    this._config = { hours: 24, show_summary: true, show_scale: true, ...config };
    this._built = false;
    this._hist = null;
    this._lastKey = null;
    this._fetchedAt = 0;
    if (this._hass) this.hass = this._hass;
  }
  getCardSize() { return 2 + Math.ceil(this._config.rooms.length / 3) * 3; }
  getGridOptions() { return { columns: 12, rows: "auto", min_columns: 6 }; }

  _rooms() { return this._config.rooms.map(r => (typeof r === "string" ? { temperature: r } : r)).filter(r => r && r.temperature); }
  _num(id) {
    const st = id && this._hass.states[id];
    if (!st || ["unavailable", "unknown", ""].includes(st.state)) return null;
    const v = parseFloat(st.state);
    return isNaN(v) ? null : v;
  }
  _name(r) {
    if (r.name) return r.name;
    const st = this._hass.states[r.temperature];
    const fn = (st && st.attributes.friendly_name) || r.temperature.split(".")[1];
    return fn.replace(/\s*(temperature sensor.*|temperature)$/i, "").trim() || fn;
  }
  _icon(r) {
    if (r.icon) return r.icon;
    const st = this._hass.states[r.temperature];
    return (st && st.attributes.icon) || "mdi:thermometer";
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._config) return;
    if (!this._built) { this._build(); this._built = true; }
    const key = JSON.stringify(this._rooms().map(r => [this._num(r.temperature), this._num(r.humidity)]));
    if (key !== this._lastKey) { this._lastKey = key; this._render(); }
    if (Date.now() - this._fetchedAt > 5 * 60 * 1000) this._fetch();
  }

  async _fetch() {
    this._fetchedAt = Date.now();
    const hours = Math.max(1, this._config.hours || 24);
    const start = new Date(Date.now() - hours * 3600000);
    const ids = this._rooms().map(r => r.temperature);
    try {
      const r = await this._hass.callWS({
        type: "recorder/statistics_during_period", start_time: start.toISOString(),
        statistic_ids: ids, period: "5minute", types: ["mean"], units: { temperature: "°C" },
      });
      this._hist = {};
      ids.forEach(id => { this._hist[id] = (r[id] || []).filter(p => typeof p.mean === "number").map(p => ({ t: +new Date(p.start), v: p.mean })); });
    } catch (e) { this._hist = {}; }
    this._render();
  }

  _more(id) {
    if (!id) return;
    const ev = new Event("hass-more-info", { bubbles: true, composed: true });
    ev.detail = { entityId: id };
    this.dispatchEvent(ev);
  }

  _build() {
    const root = this.shadowRoot || this.attachShadow({ mode: "open" });
    root.innerHTML = `<style>
      :host{display:block}
      ha-card{display:block;container-type:inline-size;padding:14px 16px 16px;color:var(--primary-text-color,#212121)}
      .head{display:flex;justify-content:space-between;align-items:baseline;gap:8px}
      .t{font-size:16px}.sub{font-size:12px;color:var(--secondary-text-color,#727272);white-space:nowrap}
      .sum{display:flex;gap:18px;margin:8px 0 12px;font-size:12px;color:var(--secondary-text-color,#727272)}
      .sum b{font-weight:400;font-size:20px;color:var(--primary-text-color,#212121);display:block;line-height:1.2;white-space:nowrap}
      .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:8px}
      .tile{all:unset;box-sizing:border-box;cursor:pointer;position:relative;overflow:hidden;background:rgba(127,127,127,.06);border-radius:14px;padding:10px 11px 30px;min-width:0;-webkit-tap-highlight-color:transparent}
      .top{display:flex;align-items:center;gap:8px;min-width:0}
      .ic{width:28px;height:28px;border-radius:9px;display:flex;align-items:center;justify-content:center;flex:none}
      .ic ha-icon{--mdc-icon-size:17px}
      .nm{font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .row{display:flex;align-items:baseline;justify-content:space-between;margin-top:6px;gap:6px}
      .v{font-size:24px;line-height:1;white-space:nowrap}.v small{font-size:12px;color:var(--secondary-text-color,#727272);margin-left:1px}
      .tr{font-size:11px;color:var(--secondary-text-color,#727272);white-space:nowrap}
      .tr.up{color:#c2410c}.tr.dn{color:#2a63b0}
      .h{font-size:11.5px;color:var(--secondary-text-color,#727272);margin-top:3px;display:flex;align-items:center;gap:3px;white-space:nowrap}
      .h svg{width:11px;height:11px;flex:none}
      .sp{position:absolute;left:0;right:0;bottom:0;height:26px;width:100%;display:block}
      .badge{position:absolute;top:9px;right:9px;font-size:10px;padding:2px 6px;border-radius:999px;background:rgba(229,83,61,.12);color:#b8392a}
      .badge.cold{background:rgba(61,127,217,.12);color:#2a63b0}
      .scale{display:flex;align-items:center;gap:8px;margin-top:10px;font-size:11px;color:var(--secondary-text-color,#727272)}
      .scale i{flex:1;height:5px;border-radius:3px;background:linear-gradient(90deg,#3d7fd9 0%,#5fb7c9 25%,#2e9d5b 45%,#f0a400 65%,#f26b2a 80%,#e5533d 100%)}
      [hidden]{display:none!important}
      @container (max-width:440px){
ha-card.auto .grid{grid-template-columns:1fr;gap:0}
ha-card.auto .tile{display:grid;grid-template-columns:28px minmax(0,1fr) 64px 62px;grid-template-areas:"ic nm sp v" "ic h sp tr";align-items:center;column-gap:10px;
          background:none;border-radius:0;padding:9px 0;border-top:1px solid var(--divider-color,#eef0f2);overflow:visible}
ha-card.auto .tile:first-child{border-top:0}
ha-card.auto .top,ha-card.auto .row{display:contents}
ha-card.auto .ic{grid-area:ic}ha-card.auto .nm{grid-area:nm;font-size:14px}ha-card.auto .h{grid-area:h;margin:0}
ha-card.auto .v{grid-area:v;text-align:right;font-size:20px}ha-card.auto .tr{grid-area:tr;text-align:right}
ha-card.auto .sp{grid-area:sp;position:static;height:26px}
ha-card.auto .badge{position:static;grid-area:nm;justify-self:end;margin-right:4px}
      }
    </style>
    <ha-card>
      <div class="head"><span class="t" id="title"></span><span class="sub" id="span"></span></div>
      <div class="sum" id="sum"></div>
      <div class="grid" id="grid"></div>
      <div class="scale" id="scale"><span>16°</span><i></i><span>32°</span></div>
    </ha-card>`;
    this._root = root;
    const $ = (id) => root.getElementById(id);
    this._$ = $;
    $("title").textContent = this._config.title || "Temperatures";
    root.querySelector("ha-card").className = this._config.layout === "tiles" ? "tiles" : "auto";
    const h = Math.max(1, this._config.hours || 24);
    $("span").textContent = `Last ${h} h`;
    $("sum").hidden = this._config.show_summary === false;
    $("scale").hidden = this._config.show_scale === false;
    this._tiles = this._rooms().map(r => {
      const b = document.createElement("button");
      b.className = "tile";
      b.innerHTML = `<div class="top"><span class="ic"><ha-icon></ha-icon></span><span class="nm"></span></div><span class="badge" hidden></span>
        <div class="row"><span class="v"></span><span class="tr"></span></div><div class="h"></div><svg class="sp" viewBox="0 0 100 26" preserveAspectRatio="none"></svg>`;
      b.addEventListener("click", () => this._more(r.temperature));
      $("grid").appendChild(b);
      return b;
    });
  }

  _render() {
    if (!this._root) return;
    const $ = this._$, rooms = this._rooms();
    const drop = `<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 3s-6 6.5-6 11a6 6 0 0 0 12 0c0-4.5-6-11-6-11z"/></svg>`;
    const fmt = (v) => (v === null ? "—" : v.toFixed(1));
    rooms.forEach((r, i) => {
      const el = this._tiles[i], t = this._num(r.temperature), h = this._num(r.humidity), c = tocColour(t);
      el.querySelector(".ic").style.cssText = `background:${c}22;color:${c}`;
      el.querySelector("ha-icon").setAttribute("icon", this._icon(r));
      el.querySelector(".nm").textContent = this._name(r);
      el.querySelector(".v").innerHTML = t === null ? "—" : `${fmt(t)}<small>°</small>`;
      el.querySelector(".h").innerHTML = r.humidity ? `${drop}${h === null ? "—" : Math.round(h) + "%"}` : "";
      const badge = el.querySelector(".badge");
      const hot = t !== null && r.hot !== undefined && r.hot !== null && t >= r.hot;
      const cold = t !== null && r.cold !== undefined && r.cold !== null && t <= r.cold;
      badge.hidden = !(hot || cold);
      badge.className = `badge${cold ? " cold" : ""}`;
      badge.textContent = hot ? "Hot" : "Cold";
      // trend and spark from recorder history
      const pts = (this._hist && this._hist[r.temperature]) || [];
      const tr = el.querySelector(".tr"), sp = el.querySelector(".sp");
      if (pts.length && t !== null) {
        const ago = pts.filter(p => p.t <= Date.now() - 55 * 60000);
        const ref = ago.length ? ago[ago.length - 1].v : pts[0].v;
        const d = t - ref;
        tr.className = `tr${d > 0.15 ? " up" : d < -0.15 ? " dn" : ""}`;
        tr.textContent = Math.abs(d) < 0.15 ? "steady" : `${d > 0 ? "▲" : "▼"} ${Math.abs(d).toFixed(1)}°/h`;
        const vals = [...pts.map(p => p.v), t], mn = Math.min(...vals), mx = Math.max(...vals), rg = mx - mn || 1;
        const t0 = Date.now() - Math.max(1, this._config.hours || 24) * 3600000, span = Date.now() - t0;
        const xy = [...pts.map(p => [(p.t - t0) / span * 100, p.v]), [100, t]].map(([x, v]) => `${Math.max(0, x).toFixed(1)},${(24 - (v - mn) / rg * 18).toFixed(1)}`);
        sp.innerHTML = `<polygon points="${xy[0].split(",")[0]},26 ${xy.join(" ")} 100,26" fill="${c}" opacity=".12"/><polyline points="${xy.join(" ")}" fill="none" stroke="${c}" stroke-width="1.3" vector-effect="non-scaling-stroke" opacity=".85"/>`;
      } else { tr.textContent = ""; sp.innerHTML = ""; }
    });

    // summary
    if (this._config.show_summary !== false) {
      const inside = rooms.filter(r => !r.outside && !r.exclude).map(r => ({ r, t: this._num(r.temperature) })).filter(x => x.t !== null);
      const out = rooms.find(r => r.outside);
      const ot = out ? this._num(out.temperature) : null;
      const avg = inside.length ? inside.reduce((s, x) => s + x.t, 0) / inside.length : null;
      const warm = inside.length ? inside.reduce((a, b) => (b.t > a.t ? b : a)) : null;
      let html = `<div>Inside avg<b>${avg === null ? "—" : avg.toFixed(1) + "°"}</b></div>`;
      if (out) html += `<div>Outside<b>${ot === null ? "—" : ot.toFixed(1) + "°"}</b></div>`;
      if (warm) html += `<div>Warmest room<b>${this._name(warm.r)}</b></div>`;
      $("sum").innerHTML = html;
    }
  }
}

const TOC_ROOM_SCHEMA = [
  { name: "name", selector: { text: {} } },
  { name: "icon", selector: { icon: {} } },
  { name: "temperature", required: true, selector: { entity: { domain: "sensor", device_class: "temperature" } } },
  { name: "humidity", selector: { entity: { domain: "sensor", device_class: "humidity" } } },
  { name: "", type: "grid", schema: [
    { name: "hot", selector: { number: { mode: "box", min: -20, max: 80, step: 0.5, unit_of_measurement: "°" } } },
    { name: "cold", selector: { number: { mode: "box", min: -20, max: 80, step: 0.5, unit_of_measurement: "°" } } },
  ] },
  { name: "", type: "grid", schema: [
    { name: "outside", selector: { boolean: {} } },
    { name: "exclude", selector: { boolean: {} } },
  ] },
];
const TOC_LABELS = {
  title: "Title", hours: "History (hours)", layout: "Layout", show_summary: "Show summary", show_scale: "Show colour scale",
  name: "Name", icon: "Icon", temperature: "Temperature sensor", humidity: "Humidity sensor", hot: "Hot alert at", cold: "Cold alert at",
  outside: "This is outside", exclude: "Leave out of inside average",
};

class TemperatureOverviewCardEditor extends HTMLElement {
  setConfig(config) {
    const norm = JSON.stringify({ ...config, type: undefined });
    if (norm === this._norm) return;
    this._norm = norm;
    this._config = { ...config };
    this._render();
  }
  set hass(hass) { this._hass = hass; (this._forms || []).forEach(f => (f.hass = hass)); }
  _emit() {
    const out = { ...this._config, type: this._config.type || "custom:temperature-overview-card" };
    this._norm = JSON.stringify({ ...out, type: undefined });
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: out }, bubbles: true, composed: true }));
  }
  _render() {
    this.innerHTML = "";
    this._forms = [];
    const top = document.createElement("ha-form");
    top.computeLabel = (s) => TOC_LABELS[s.name] || s.name;
    top.schema = [{ name: "title", selector: { text: {} } }, { name: "hours", selector: { number: { mode: "box", min: 1, max: 168 } } },
      { name: "layout", selector: { select: { mode: "dropdown", options: [{ value: "auto", label: "Tiles, list on narrow columns" }, { value: "tiles", label: "Always tiles" }] } } },
      { name: "", type: "grid", schema: [{ name: "show_summary", selector: { boolean: {} } }, { name: "show_scale", selector: { boolean: {} } }] }];
    top.data = { hours: 24, layout: "auto", show_summary: true, show_scale: true, ...this._config };
    top.hass = this._hass;
    top.addEventListener("value-changed", (e) => { this._config = { ...this._config, ...e.detail.value }; this._emit(); });
    this.appendChild(top);
    this._forms.push(top);
    (this._config.rooms || []).forEach((r0, i) => {
      const r = typeof r0 === "string" ? { temperature: r0 } : r0;
      const box = document.createElement("details");
      box.style.cssText = "border:1px solid var(--divider-color);border-radius:12px;padding:8px 12px;margin-top:10px";
      const s = document.createElement("summary");
      s.style.cssText = "cursor:pointer;font-weight:500;display:flex;justify-content:space-between;align-items:center";
      s.innerHTML = `<span>${r.name || r.temperature || "Room " + (i + 1)}</span>`;
      const ctl = document.createElement("span");
      const mk = (label, fn) => { const b = document.createElement("mwc-button"); b.textContent = label; b.addEventListener("click", (ev) => { ev.preventDefault(); fn(); }); ctl.appendChild(b); };
      if (i > 0) mk("↑", () => { const a = [...this._config.rooms]; [a[i - 1], a[i]] = [a[i], a[i - 1]]; this._config.rooms = a; this._emit(); this._render(); });
      mk("Remove", () => { this._config.rooms = this._config.rooms.filter((_, k) => k !== i); this._emit(); this._render(); });
      s.appendChild(ctl);
      box.appendChild(s);
      const form = document.createElement("ha-form");
      form.computeLabel = (sc) => TOC_LABELS[sc.name] || sc.name;
      form.schema = TOC_ROOM_SCHEMA;
      form.data = r;
      form.hass = this._hass;
      form.addEventListener("value-changed", (e) => {
        const nr = { ...e.detail.value };
        Object.keys(nr).forEach(k => { if (nr[k] === "" || nr[k] == null || nr[k] === false) delete nr[k]; });
        this._config.rooms = this._config.rooms.map((x, k) => (k === i ? nr : x));
        this._emit();
      });
      box.appendChild(form);
      this._forms.push(form);
      this.appendChild(box);
    });
    const add = document.createElement("mwc-button");
    add.textContent = "Add room";
    add.style.marginTop = "8px";
    add.addEventListener("click", () => { this._config.rooms = [...(this._config.rooms || []), {}]; this._emit(); this._render(); });
    this.appendChild(add);
  }
}

if (!customElements.get("temperature-overview-card")) customElements.define("temperature-overview-card", TemperatureOverviewCard);
if (!customElements.get("temperature-overview-card-editor")) customElements.define("temperature-overview-card-editor", TemperatureOverviewCardEditor);
window.customCards = window.customCards || [];
if (!window.customCards.find(c => c.type === "temperature-overview-card")) {
  window.customCards.push({
    type: "temperature-overview-card",
    name: "Temperature Overview Card",
    description: "Every room's temperature and humidity: tiles in wide columns, a compact list on phones, 24-hour lines, change per hour and hot or cold alerts.",
    preview: true,
    documentationURL: "https://github.com/mycrouch/temperature-overview-card",
  });
}
