export default function mainEmoteMenuGrid(CPX) {
  const EM = CPX.emoteMenu;
  const HEAD = 30;
  const NOTE = 48;
  const ROW_MIN = 40;
  const GAP = 2;
  const PADX = 8;
  const TOP_PAD = 2;
  const OVERSCAN = 240;
  const IMG_DELAY = 90;
  const PRE_MAX = 16;
  const PRE_WAIT = 30000;
  const PRE_HOLD = 400;
  const PRE_KICK = 120;

  class Grid {
    constructor(o) {
      this.o = o;
      this.scroll = o.scroll;
      this.space = o.space;
      this.sections = [];
      this.rows = [];
      this.flat = [];
      this.sel = -1;
      this.kb = false;
      this.width = 0;
      this.rendered = new Map();
      this.raf = 0;
      this.alive = true;
      this.nav = "";
      this.pool = null;
      this.fillNow = false;
      this.preDone = new Set();
      this.preBusy = 0;
      this.preDown = 0;
      this.preUp = -1;
      this.preT = 0;
    }

    set(sections) {
      this.sections = Array.isArray(sections) ? sections : [];
      this.relayout();
    }

    relayout(o) {
      const w = this.scroll.clientWidth;
      if (!w) return false;
      const secOf = (fi) => this.rows[this.flat[fi].row].sec;
      let anchors = null;
      if (o && o.anchor && this.rows.length) {
        const top = this.scroll.scrollTop;
        const bottom = top + (this.scroll.clientHeight || 320);
        anchors = [];

        for (const r of this.rows) {
          if (r.y > bottom || anchors.length >= 48) break;
          if (r.y + r.h <= top || r.t !== "cells") continue;
          for (const fi of r.cells) anchors.push({ sec: r.sec, k: this.flat[fi].it.k, off: r.y - top });
        }
      }
      const keep = this.sel >= 0 && this.flat[this.sel] ? { sec: secOf(this.sel), k: this.flat[this.sel].it.k } : null;

      const pool = new Map();
      for (const n of this.rendered.values()) {
        for (const b of n.children) {
          if (!b.dataset || !b.dataset.filled || b.dataset.i == null) continue;
          const f = this.flat[+b.dataset.i];
          if (!f) continue;
          let a = pool.get(f.it.k);
          if (!a) pool.set(f.it.k, (a = []));
          a.push({ sec: this.rows[f.row].sec, el: b });
        }
      }
      this.width = w;
      const inner = Math.max(40, w - PADX * 2);
      const rows = [];
      const flat = [];
      const at = new Map();
      let y = TOP_PAD;
      const push = (r) => {
        r.y = y;
        y += r.h;
        rows.push(r);
      };
      for (const s of this.sections) {
        if (s.title != null)
          push({
            t: "head",
            nav: s.nav,
            sec: s.id,
            title: s.title,
            n: s.count && s.items ? s.items.length : null,
            h: HEAD,
          });
        if (s.state === "loading") {
          push({ t: "skel", nav: s.nav, sec: s.id, h: ROW_MIN });
          push({ t: "note", nav: s.nav, sec: s.id, text: s.text, h: NOTE - 12, dim: true });
        } else if (s.state === "note" || !s.items || !s.items.length) {
          push({ t: "note", nav: s.nav, sec: s.id, text: s.text || s.empty || "", h: NOTE });
        } else {
          let row = null;
          let x = 0;
          for (const it of s.items) {
            const tl = this.o.tile(it);
            const tw = Math.min(inner, Math.max(1, Math.round(tl.w)));
            if (!row || (row.cells.length && x + tw > inner)) {
              if (row) push(row);
              row = { t: "cells", nav: s.nav, sec: s.id, cells: [], h: ROW_MIN };
              x = 0;
            }
            const ak = s.id + "\n" + it.k;
            if (!at.has(ak)) at.set(ak, flat.length);
            row.cells.push(flat.length);
            flat.push({ it, row: rows.length, x, w: tw });
            row.h = Math.max(row.h, Math.round(tl.h));
            x += tw + GAP;
          }
          if (row) push(row);
        }
      }
      this.rows = rows;
      this.flat = flat;
      this.space.style.height = y + 8 + "px";
      for (const n of this.rendered.values()) n.remove();
      this.rendered.clear();

      this.sel = !keep
        ? -1
        : at.has(keep.sec + "\n" + keep.k)
          ? at.get(keep.sec + "\n" + keep.k)
          : flat.findIndex((f) => f.it.k === keep.k);
      if (anchors) {
        for (const a of anchors) {
          const i = at.get(a.sec + "\n" + a.k);
          if (i == null) continue;
          this.scroll.scrollTop = Math.max(0, rows[flat[i].row].y - a.off);
          break;
        }
      }

      this.pool = pool;
      this.fillNow = true;
      try {
        this.paint();
      } finally {
        this.fillNow = false;
        this.pool = null;
      }
      return true;
    }

    take(k, sec) {
      const a = this.pool && this.pool.get(k);
      if (!a || !a.length) return null;
      let i = a.findIndex((x) => x.sec === sec);
      if (i < 0) i = 0;
      return a.splice(i, 1)[0].el;
    }

    schedule() {
      if (!this.raf && this.alive)
        this.raf = requestAnimationFrame(() => CPX.safely("emote-menu:paint", () => this.paint()));
    }

    paint() {
      this.raf = 0;
      if (!this.alive) return;
      const rows = this.rows;
      const top = this.scroll.scrollTop;
      const h = this.scroll.clientHeight || 320;
      const lo = top - OVERSCAN;
      const hi = top + h + OVERSCAN;

      let a = 0;
      let b = rows.length - 1;
      let first = rows.length;
      while (a <= b) {
        const m = (a + b) >> 1;
        if (rows[m].y + rows[m].h >= lo) {
          first = m;
          b = m - 1;
        } else a = m + 1;
      }
      let last = first - 1;
      for (let i = first; i < rows.length && rows[i].y <= hi; i++) last = i;
      for (const [i, n] of this.rendered) {
        if (i < first || i > last) {
          n.remove();
          this.rendered.delete(i);
        }
      }
      let frag = null;
      for (let i = first; i <= last; i++) {
        if (this.rendered.has(i)) continue;
        const n = this.rowEl(rows[i]);
        this.rendered.set(i, n);
        (frag || (frag = document.createDocumentFragment())).appendChild(n);
      }
      if (frag) this.space.appendChild(frag);
      this.spy(top, h);
      this.preKick();
      this.vis = [first, last];
      this.port = [top, top + h];
      if (this.o.onView) CPX.safely("emote-menu:view", () => this.o.onView());
    }

    visibleRange() {
      if (!this.vis) return null;
      let a = -1;
      let b = -1;
      for (let i = this.vis[0]; i <= this.vis[1]; i++) {
        const r = this.rows[i];
        if (!r || r.t !== "cells" || !r.cells.length) continue;
        if (a < 0) a = r.cells[0];
        b = r.cells[r.cells.length - 1];
      }
      return a < 0 ? null : [a, b];
    }

    rank(fi) {
      const f = this.flat[fi];
      const r = f && this.rows[f.row];
      if (!r || !this.port) return 1e9;
      const [top, bot] = this.port;
      if (r.y + r.h > top && r.y < bot) return fi;
      return 1e6 + (r.y >= bot ? r.y - bot : top - (r.y + r.h));
    }

    rowEl(r) {
      const el = (t, a, k) => CPX.el(t, a, k);
      let n;
      if (r.t === "head") {
        n = el("div", { class: "cpx-emm-head" }, [el("span", { class: "cpx-emm-head__t", text: r.title })]);
        if (r.n != null) n.appendChild(el("span", { class: "cpx-emm-head__n", text: String(r.n) }));
      } else if (r.t === "note") {
        n = el("div", {
          class: "cpx-emm-note" + (r.dim ? " cpx-emm-note--dim" : " cpx-mz cpx-k1 cpx-t-well"),
          text: r.text,
        });
      } else if (r.t === "skel") {
        n = el("div", { class: "cpx-emm-cells", "aria-hidden": "true" });
        const k = Math.max(4, Math.floor((this.width - PADX * 2) / (ROW_MIN + GAP)));
        for (let i = 0; i < k; i++)
          n.appendChild(el("span", { class: "cpx-emm-cell cpx-emm-cell--skel" }, [el("span", { class: "cpx-skel" })]));
      } else {
        n = el("div", { class: "cpx-emm-cells", role: "presentation" });
        for (const fi of r.cells) {
          const f = this.flat[fi];
          let c = this.take(f.it.k, r.sec);
          if (c) {
            c.dataset.i = String(fi);
            c.classList.toggle("cpx-sel", fi === this.sel);
            if (this.o.update) this.o.update(c, f.it, fi);
          } else {
            c = this.o.cell(f.it, fi);
            if (fi === this.sel) c.classList.add("cpx-sel");
          }
          c.style.width = f.w + "px";
          n.appendChild(c);
        }
        if (this.fillNow) this.fill(n);
        else this.fillLater(n);
      }
      n.classList.add("cpx-emm-row");
      n.style.height = r.h + "px";
      n.style.transform = "translateY(" + r.y + "px)";
      return n;
    }

    fill(row) {
      CPX.safely("emote-menu:img", () => {
        for (const b of row.children) {
          const f = this.flat[+b.dataset.i];
          if (f && !b.dataset.filled) {
            b.dataset.filled = "1";
            this.o.fill(b, f.it);
          }
        }
      });
    }

    fillLater(row) {
      setTimeout(() => {
        if (!this.alive || !row.isConnected) return;
        this.fill(row);
      }, IMG_DELAY);
    }

    preKick() {
      if (!this.o.pre || !this.alive) return;
      clearTimeout(this.preT);
      this.preT = setTimeout(() => {
        this.preT = 0;
        const at = this.visibleIndex();
        this.preDown = at;
        this.preUp = at - 1;
        this.prePump();
      }, PRE_KICK);
    }

    visibleIndex() {
      const top = this.scroll.scrollTop;
      for (const r of this.rows) if (r.t === "cells" && r.y + r.h > top) return r.cells[0];
      return 0;
    }

    preNext() {
      const f = this.flat;
      while (this.preDown < f.length) {
        const it = f[this.preDown++].it;
        if (!this.preDone.has(it.k)) return it;
      }
      while (this.preUp >= 0 && this.preUp < f.length) {
        const it = f[this.preUp--].it;
        if (!this.preDone.has(it.k)) return it;
      }
      return null;
    }

    preActive() {
      return (
        this.alive &&
        !!this.o.pre &&
        (this.preBusy > 0 || this.preT !== 0 || this.preDown < this.flat.length || this.preUp >= 0)
      );
    }

    prePump() {
      const R = CPX.imgRoute;
      if (this.alive && R && R.pending && R.pending(1) > 0) {
        clearTimeout(this.preHoldT);
        this.preHoldT = setTimeout(() => this.prePump(), PRE_HOLD);
        return;
      }
      while (this.alive && this.preBusy < PRE_MAX) {
        const it = this.preNext();
        if (!it) {
          if (!this.preBusy && this.o.onPreIdle) CPX.safely("emote-menu:pre-idle", () => this.o.onPreIdle());
          return;
        }
        this.preDone.add(it.k);
        const im = CPX.safely("emote-menu:pre", () => this.o.pre(it));
        if (!im) continue;
        this.preBusy++;
        let fin = false;
        const done = () => {
          if (fin) return;
          fin = true;
          clearTimeout(t);
          this.preBusy--;
          this.prePump();
        };
        const t = setTimeout(done, PRE_WAIT);
        im.addEventListener("load", done, { once: true });
        im.addEventListener("error", done, { once: true });
      }
    }

    node(i) {
      return this.space.querySelector('.cpx-emm-cell[data-i="' + i + '"]');
    }
    indexOf(el) {
      const c = el && el.closest ? el.closest(".cpx-emm-cell[data-i]") : null;
      return c && this.space.contains(c) ? +c.dataset.i : -1;
    }
    selected() {
      return this.sel >= 0 && this.flat[this.sel] ? this.flat[this.sel].it : null;
    }

    spy(top, h) {
      if (!this.rows.length) return;
      let nav = this.rows[0].nav;
      if (top > 0 && top + h >= this.scroll.scrollHeight - 2) {
        for (const r of this.rows) if (r.t === "head" && r.y < top + h - HEAD) nav = r.nav;
      } else {
        for (const r of this.rows) {
          if (r.y > top + 8) break;
          nav = r.nav;
        }
      }
      if (nav !== this.nav) {
        this.nav = nav;
        if (this.o.onSpy) this.o.onSpy(nav);
      }
    }

    jump(nav, smooth) {
      const r = this.rows.find((x) => x.nav === nav);
      if (!r) return false;
      const top = Math.max(0, r.y - TOP_PAD);
      if (smooth) this.scroll.scrollTo({ top, behavior: "smooth" });
      else {
        this.scroll.scrollTop = top;
        this.paint();
      }
      return true;
    }

    setSel(i, scroll) {
      const old = this.sel;
      this.sel = i;
      if (old >= 0 && old !== i) {
        const c = this.node(old);
        if (c) c.classList.remove("cpx-sel");
      }
      if (i >= 0 && scroll) this.ensureVisible(i);
      const c = i >= 0 ? this.node(i) : null;
      if (c) c.classList.add("cpx-sel");
      if (this.o.onSel) this.o.onSel(this.selected());
    }

    ensureVisible(i) {
      const f = this.flat[i];
      if (!f) return;
      const r = this.rows[f.row];
      const prev = this.rows[f.row - 1];
      const y0 = prev && prev.t === "head" ? prev.y : r.y;
      const top = this.scroll.scrollTop;
      const h = this.scroll.clientHeight;
      if (y0 < top) this.scroll.scrollTop = y0;
      else if (r.y + r.h > top + h) this.scroll.scrollTop = r.y + r.h - h + 6;
      this.paint();
    }

    moveRow(d) {
      const F = this.flat;
      if (!F.length) return true;
      if (this.sel < 0) {
        if (d > 0) this.setSel(0, true);
        return d > 0;
      }
      const cur = F[this.sel];
      let r = cur.row + d;
      while (r >= 0 && r < this.rows.length && this.rows[r].t !== "cells") r += d;
      if (r < 0) return false;
      if (r >= this.rows.length) return true;
      const mid = cur.x + cur.w / 2;
      let best = -1;
      let bd = Infinity;
      for (const fi of this.rows[r].cells) {
        const f = F[fi];
        const dd = Math.abs(f.x + f.w / 2 - mid);
        if (dd < bd) ((bd = dd), (best = fi));
      }
      this.setSel(best, true);
      return true;
    }

    key(e, o) {
      const k = e.key;
      switch (k) {
        case "ArrowDown":
        case "ArrowUp":
          if (k === "ArrowDown" && !this.kb && this.sel >= 0) {
            this.kb = true;
            this.setSel(this.sel, true);
            return true;
          }
          this.kb = true;
          if (!this.moveRow(k === "ArrowDown" ? 1 : -1)) {
            this.setSel(-1);
            this.kb = false;
            this.scroll.scrollTop = 0;
            this.paint();
            if (o && o.onTop) o.onTop();
          }
          return true;
        case "ArrowRight":
        case "ArrowLeft":
          if (!this.kb || this.sel < 0) return false;
          this.setSel(Math.max(0, Math.min(this.flat.length - 1, this.sel + (k === "ArrowRight" ? 1 : -1))), true);
          return true;
        case "Home":
        case "End":
          if (!this.kb || !this.flat.length) return false;
          this.setSel(k === "Home" ? 0 : this.flat.length - 1, true);
          return true;
        case "PageDown":
        case "PageUp": {
          if (!this.kb) return false;
          const n = Math.max(1, Math.floor(this.scroll.clientHeight / ROW_MIN) - 1);
          for (let i = 0; i < n; i++) if (!this.moveRow(k === "PageDown" ? 1 : -1)) break;
          return true;
        }
      }
      return false;
    }

    find(name) {
      return this.flat.findIndex((f) => f.it.n === name || f.it.e === name || f.it.k === name);
    }

    reset() {
      this.kb = false;
      this.sel = -1;
      this.scroll.scrollTop = 0;
    }

    destroy() {
      this.alive = false;
      cancelAnimationFrame(this.raf);
      clearTimeout(this.preT);
      for (const n of this.rendered.values()) n.remove();
      this.rendered.clear();
    }

    get cols() {
      const r = this.rows.find((x) => x.t === "cells");
      return r ? r.cells.length : 0;
    }
  }

  EM.Grid = Grid;
  EM.GRID = { HEAD, NOTE, ROW_MIN, GAP, PADX };
}
