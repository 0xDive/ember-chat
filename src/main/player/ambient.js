export default function mainPlayerAmbient(CPX) {
  CPX.ambient = (() => {
    const log = CPX.log("ambient");
    const AW = 64;
    const AH = 36;
    const RES = 2;
    const RES_ECO = 6;
    const BLUR_PX = 60;
    const ROOM = ".chat-room, .video-chat";
    const SX = 1.3;
    const B_GECKO_MS = 66;
    const MODES = {
      smooth: { fps: 12, tau: 0.45 },
      fast: { fps: 30, tau: 0.08 },
      max: { fps: 60, tau: 0.08 },
      eco: { fps: 4, tau: 0.6 },
    };
    const LEVELS = { soft: { out: 0.5, fill: 0.7 }, normal: { out: 0.75, fill: 0.85 }, bright: { out: 1, fill: 1 } };
    const GECKO = typeof navigator !== "undefined" && /Firefox\//.test(navigator.userAgent);
    const HOLD_MS = 150;
    const PACE_SLACK_MS = 8;
    const FADE_MS = 520;

    CPX.i18n.add({
      ru: {
        "amb.on": "Подсветка: вкл. · выключить",
        "amb.off": "Подсветка: выкл. · включить",
      },
      en: {
        "amb.on": "Ambient light: on · turn off",
        "amb.off": "Ambient light: off · turn on",
      },
    });

    const S = {
      want: true,
      active: false,
      video: null,
      full: false,
      mode: "smooth",
      eco: false,
      drag: false,
      gl: null,
      glLost: 0,
      forced2d: false,
      g2: null,
      cv: { A: null, B: null, C: null, D: null },
      dwrap: null,
      geo: null,
      vfc: 0,
      raf: 0,
      last: 0,
      next: 0,
      lastT: -1,
      first: true,
      visible: true,
      io: null,
      ro: null,
      costs: [],
      holdT: 0,
      stats: { frames: 0, path: "", renderer: "" },
      chatover: false,
      tchat: false,
      theatre: false,
      mod: false,
      tileMo: null,
      tileRoot: null,
      bAt: 0,
      dAt: 0,
    };

    const root = () => document.documentElement;

    const TWITCH = {
      name: "twitch",

      when() {
        const kind = CPX.route && CPX.route.kind;
        const pageOk = kind === "channel" || kind === "video";
        const mod = kind === "moderator";
        if (!(pageOk || mod || kind === "player") || document.querySelector(".channel-root--home")) return null;
        const p = CPX.player.get();
        let v = p && p.video;

        if (v && document.querySelector('[data-a-target="content-classification-gate-overlay"]')) v = null;
        return { video: v, full: (pageOk || mod) && TWITCH.isDark(), mod };
      },
      isDark: () => !root().classList.contains("tw-root--theme-light"),
      theatre: () => !!document.querySelector(".persistent-player--theatre"),

      player: (v) => v.closest(".video-player__container"),

      page: (v, mod) => (mod ? document.body : document.querySelector(".root-scrollable__wrapper")),
      column: () => document.querySelector(".channel-root__right-column"),
      room: (col) => (col ? col.querySelector(ROOM) : null),

      panels: ".top-nav__menu, .cpx-amb-gnav",
      b: true,
      dAlways: false,
      extras: true,
    };
    let SITE = TWITCH;
    const isDark = () => SITE.isDark();
    const level = () => LEVELS[CPX.settings.get("player.ambientLevel")] || LEVELS.normal;
    const dimLevel = () => {
      const v = CPX.settings.get("player.ambientDim");
      return v === "off" ? 0 : v === "lot" ? 2 : 1;
    };
    const chatOn = () => CPX.settings.get("player.ambientChat") !== false;
    const theatre = () => SITE.theatre();

    const modeKey = () => {
      const m = CPX.settings.get("player.ambientResponse");
      return MODES[m] ? m : "fast";
    };
    const params = () => MODES[S.eco ? "eco" : modeKey()];
    const res = () => (S.eco ? RES_ECO : RES);
    const forced = () => typeof matchMedia === "function" && matchMedia("(forced-colors: active)").matches;
    const reduced = () => CPX.mz.reduced();

    const VS = "attribute vec2 p;varying vec2 uv;void main(){uv=p*0.5+0.5;gl_Position=vec4(p,0.0,1.0);}";
    const PREC = "#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n";

    const FS_DOWN =
      PREC +
      "varying vec2 uv;uniform sampler2D t;uniform vec2 fp;void main(){vec3 s=vec3(0.0);for(int i=0;i<6;i++){for(int j=0;j<6;j++){" +
      "vec2 o=(vec2(float(i),float(j))+0.5)/6.0-0.5;s+=texture2D(t,uv+o*fp).rgb;}}gl_FragColor=vec4(s/36.0,1.0);}";

    const FS_BLEND =
      PREC +
      "varying vec2 uv;uniform sampler2D c;uniform sampler2D q;uniform float a;uniform float af;uniform float first;void main(){" +
      "vec3 n=texture2D(c,uv).rgb;vec3 o=texture2D(q,uv).rgb;float d=max(max(abs(n.r-o.r),abs(n.g-o.g)),abs(n.b-o.b));" +
      "float k=first>0.5?1.0:mix(a,af,smoothstep(0.12,0.3,d));vec3 s=(n-o)*k;" +
      "s=sign(s)*max(abs(s),step(0.5/255.0,abs(n-o))*(1.0/255.0));gl_FragColor=vec4(clamp(o+s,0.0,1.0),1.0);}";

    const FS_FIELD =
      PREC +
      "varying vec2 uv;uniform sampler2D t;uniform vec2 fs;uniform vec4 cr;uniform vec4 dr;uniform vec3 sp;uniform vec2 br;" +
      "uniform float o0;uniform float oe;uniform float bars;uniform vec4 bd;uniform float gr;" +
      "float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}" +
      "vec3 at(vec2 q){return texture2D(t,vec2(q.x,1.0-q.y)).rgb;}" +
      "void main(){vec2 px=vec2(uv.x,1.0-uv.y)*fs;vec2 cu=(px-cr.xy)/max(cr.zw-cr.xy,vec2(1.0));vec2 q=clamp(cu,vec2(0.03),vec2(0.97));" +
      "vec3 c=at(q)*0.2;" +
      "c+=at(q+vec2(br.x,0.0))*0.08;c+=at(q-vec2(br.x,0.0))*0.08;c+=at(q+vec2(0.0,br.y))*0.08;c+=at(q-vec2(0.0,br.y))*0.08;" +
      "c+=at(q+br*0.7)*0.06;c+=at(q-br*0.7)*0.06;c+=at(q+vec2(br.x,-br.y)*0.7)*0.06;c+=at(q+vec2(-br.x,br.y)*0.7)*0.06;" +
      "c+=at(q+vec2(br.x*0.5,0.0))*0.06;c+=at(q-vec2(br.x*0.5,0.0))*0.06;c+=at(q+vec2(0.0,br.y*0.5))*0.06;c+=at(q-vec2(0.0,br.y*0.5))*0.06;" +
      "float g=dot(c,vec3(0.299,0.587,0.114));c=clamp(mix(vec3(g),c,1.25),0.0,1.0);c=min(vec3(0.92),1.15*pow(c,vec3(0.8)));" +
      "float a;if(bars<0.5){float dx=max(max(dr.x-px.x,px.x-dr.z),0.0)/sp.x;float dt=max(dr.y-px.y,0.0)/sp.y;float db=max(px.y-dr.w,0.0)/sp.z;" +
      "float e=sqrt(dx*dx+dt*dt+db*db);a=o0*pow(max(1.0-e,0.0),2.4);}else{" +
      "float tx=max(max((cr.x-px.x)/max(bd.x,1.0),(px.x-cr.z)/max(bd.z,1.0)),0.0);float ty=max(max((cr.y-px.y)/max(bd.y,1.0),(px.y-cr.w)/max(bd.w,1.0)),0.0);" +
      "a=mix(o0,oe,pow(clamp(max(tx,ty),0.0,1.0),1.2));}" +
      "c+=(h(floor(px))-0.5)*gr;gl_FragColor=vec4(clamp(c,0.0,1.0)*a,a);}";

    function makeGL() {
      const c = document.createElement("canvas");
      let gl = null;
      try {
        gl = c.getContext("webgl", {
          alpha: true,
          premultipliedAlpha: true,
          antialias: false,
          depth: false,
          stencil: false,
          preserveDrawingBuffer: false,
          powerPreference: "low-power",
        });
      } catch (_) {}
      if (!gl) return null;
      const sh = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error("шейдер: " + gl.getShaderInfoLog(s));
        return s;
      };
      const prog = (fs) => {
        const p = gl.createProgram();
        gl.attachShader(p, sh(gl.VERTEX_SHADER, VS));
        gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
        gl.bindAttribLocation(p, 0, "p");
        gl.linkProgram(p);
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error("программа: " + gl.getProgramInfoLog(p));
        const u = {};
        const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
        for (let i = 0; i < n; i++) {
          const info = gl.getActiveUniform(p, i);
          u[info.name] = gl.getUniformLocation(p, info.name);
        }
        return { p, u };
      };
      const tex = (w, h) => {
        const t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        if (w) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        return t;
      };
      const fbo = (t) => {
        const f = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, f);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
        return f;
      };
      try {
        const R = {
          c,
          gl,
          down: prog(FS_DOWN),
          blend: prog(FS_BLEND),
          field: prog(FS_FIELD),
          vid: tex(0, 0),
          cur: tex(AW, AH),
          acc: [tex(AW, AH), tex(AW, AH)],
          k: 0,
          lost: false,
        };
        R.fCur = fbo(R.cur);
        R.fAcc = [fbo(R.acc[0]), fbo(R.acc[1])];
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        const buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        gl.disable(gl.DEPTH_TEST);
        gl.disable(gl.BLEND);
        c.addEventListener("webglcontextlost", (e) => {
          e.preventDefault();
          R.lost = true;
        });

        try {
          const ext = gl.getExtension("WEBGL_debug_renderer_info");
          S.stats.renderer = String(
            (ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || "",
          );
        } catch (_) {}
        return R;
      } catch (e) {
        log.warn("WebGL не собрался:", e.message);
        return null;
      }
    }
    const softGL = () => /swiftshader|llvmpipe|basic render|software|microsoft basic/i.test(S.stats.renderer);

    function glFrame(dt) {
      const R = S.gl;
      const gl = R.gl;
      const v = S.video;

      if (R.soft === undefined) R.soft = softGL();
      let src = v;
      if (R.soft) {
        if (!R.small) {
          R.small = document.createElement("canvas");
          R.small.width = 256;
          R.small.height = 144;
          R.sx = R.small.getContext("2d");
        }
        try {
          R.sx.drawImage(v, 0, 0, 256, 144);
        } catch (e) {
          log.info("кадр в холст не взялся — запасной путь:", e && e.name);
          return false;
        }
        src = R.small;
      }
      gl.bindTexture(gl.TEXTURE_2D, R.vid);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      try {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      } catch (e) {
        log.info("кадр в WebGL не взялся — запасной путь:", e && e.name);
        return false;
      }
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);

      gl.bindFramebuffer(gl.FRAMEBUFFER, R.fCur);
      gl.viewport(0, 0, AW, AH);
      gl.useProgram(R.down.p);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, R.vid);
      gl.uniform1i(R.down.u.t, 0);
      gl.uniform2f(R.down.u.fp, 1 / AW, 1 / AH);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      const p = params();
      const tau = reduced() ? Math.max(p.tau, 1.2) : p.tau;
      const a = 1 - Math.exp(-Math.max(0.001, dt) / tau);
      const prev = R.k;
      const next = 1 - R.k;
      gl.bindFramebuffer(gl.FRAMEBUFFER, R.fAcc[next]);
      gl.useProgram(R.blend.p);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, R.cur);
      gl.uniform1i(R.blend.u.c, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, R.acc[prev]);
      gl.uniform1i(R.blend.u.q, 1);
      gl.uniform1f(R.blend.u.a, a);
      gl.uniform1f(R.blend.u.af, Math.max(a, 0.5));
      gl.uniform1f(R.blend.u.first, S.first ? 1 : 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      R.k = next;
      gl.activeTexture(gl.TEXTURE0);
      return true;
    }

    function glField(x, y, w, h, cr, dr, sp, o0, bars, bd, oe) {
      const R = S.gl;
      const gl = R.gl;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(x, y, w, h);
      gl.useProgram(R.field.p);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, R.acc[R.k]);
      const u = R.field.u;
      gl.uniform1i(u.t, 0);
      gl.uniform2f(u.fs, w, h);
      gl.uniform4f(u.cr, cr[0], cr[1], cr[2], cr[3]);
      gl.uniform4f(u.dr, dr[0], dr[1], dr[2], dr[3]);
      gl.uniform3f(u.sp, sp[0], sp[1], sp[2]);
      const cw = Math.max(1, cr[2] - cr[0]);
      const ch = Math.max(1, cr[3] - cr[1]);
      const r = res();
      gl.uniform2f(u.br, BLUR_PX / r / cw, BLUR_PX / r / ch);
      gl.uniform1f(u.o0, o0);
      gl.uniform1f(u.oe, oe);
      gl.uniform1f(u.bars, bars ? 1 : 0);
      gl.uniform4f(u.bd, bd[0], bd[1], bd[2], bd[3]);
      gl.uniform1f(u.gr, r <= 2 ? 6 / 255 : 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    const W2D = 192;
    const H2D = 108;
    function make2D() {
      const c = document.createElement("canvas");
      c.width = W2D;
      c.height = H2D;
      return { c, x: c.getContext("2d", { alpha: false }), mask: null, mkey: "" };
    }

    function mask2d(w, h, sx, st, sb, o0) {
      const m = document.createElement("canvas");
      m.width = w;
      m.height = h;
      const x = m.getContext("2d");
      const stops = (g, a, b, len, k) => {
        const ea = Math.min(0.49, a / len);
        const eb = Math.min(0.49, b / len);
        g.addColorStop(0, "rgba(0,0,0,0)");
        g.addColorStop(ea * 0.35, "rgba(0,0,0," + 0.12 * k + ")");
        g.addColorStop(ea * 0.7, "rgba(0,0,0," + 0.5 * k + ")");
        g.addColorStop(ea, "rgba(0,0,0," + k + ")");
        g.addColorStop(1 - eb, "rgba(0,0,0," + k + ")");
        g.addColorStop(1 - eb * 0.7, "rgba(0,0,0," + 0.5 * k + ")");
        g.addColorStop(1 - eb * 0.35, "rgba(0,0,0," + 0.12 * k + ")");
        g.addColorStop(1, "rgba(0,0,0,0)");
      };
      const gx = x.createLinearGradient(0, 0, w, 0);
      stops(gx, sx, sx, w, o0);
      x.fillStyle = gx;
      x.fillRect(0, 0, w, h);
      x.globalCompositeOperation = "destination-in";
      const gy = x.createLinearGradient(0, 0, 0, h);
      stops(gy, st, sb, h, 1);
      x.fillStyle = gy;
      x.fillRect(0, 0, w, h);
      return m;
    }

    function layer(name, cls) {
      let c = S.cv[name];
      if (!c) {
        c = document.createElement("canvas");
        c.className = "cpx-own cpx-amb-l cpx-amb-" + (cls || name.toLowerCase());
        c.setAttribute("aria-hidden", "true");
        c.ctx = c.getContext("2d");
        S.cv[name] = c;
      }
      return c;
    }
    function mount() {
      const v = S.video;
      const C = layer("C");
      const host = v && SITE.player(v);
      if (host && C.parentNode !== host) host.insertBefore(C, host.firstChild);

      const wrap = S.full && SITE.page(v, S.mod);

      let A;
      if (S.gl && GECKO && !softGL()) {
        A = S.gl.c;
        if (!A.classList.contains("cpx-amb-a")) {
          A.className = "cpx-own cpx-amb-l cpx-amb-a";
          A.setAttribute("aria-hidden", "true");
        }
      } else A = layer("A2", "a");
      if (S.cv.A && S.cv.A !== A) S.cv.A.remove();
      S.cv.A = A;
      A.classList.toggle("cpx-amb-fix", S.mod);

      if (wrap && !S.theatre) {
        if (A.parentNode !== wrap) wrap.insertBefore(A, wrap.firstChild);
      } else if (A.parentNode) A.remove();
      const B = layer("B");

      if (S.full && !S.theatre && !S.mod && SITE.b) {
        if (B.parentNode !== document.body && document.body) document.body.appendChild(B);
      } else if (B.parentNode) B.remove();

      const D = layer("D");
      if (!S.dwrap) {
        S.dwrap = document.createElement("div");
        S.dwrap.className = "cpx-own cpx-amb-dwrap";
        S.dwrap.setAttribute("aria-hidden", "true");
      }
      if (D.parentNode !== S.dwrap) S.dwrap.appendChild(D);

      const col = S.full && S.tchat && chatOn() && SITE.column();
      if (col && SITE.room(col)) {
        if (S.dwrap.parentNode !== col) col.insertBefore(S.dwrap, col.firstChild);
      } else if (S.dwrap.parentNode) S.dwrap.remove();
    }
    function unmount() {
      for (const k of ["A", "B", "C"]) if (S.cv[k]) S.cv[k].remove();
      if (S.dwrap) S.dwrap.remove();
    }

    function release() {
      for (const k of ["A", "B", "C", "D"]) {
        const c = S.cv[k];
        if (c && !c.isConnected) c.width = c.height = 1;
      }
      if (S.gl) {
        try {
          const x = S.gl.gl.getExtension("WEBGL_lose_context");
          if (x) x.loseContext();
        } catch (_) {}
        S.gl.c.width = S.gl.c.height = 1;
        S.gl = null;
      }
      if (S.g2) S.g2 = null;
    }

    function contentRect(v) {
      const r = v.getBoundingClientRect();
      const vw = v.videoWidth;
      const vh = v.videoHeight;
      if (!(r.width > 0 && r.height > 0 && vw > 0 && vh > 0)) return null;
      const s = Math.min(r.width / vw, r.height / vh);
      const w = vw * s;
      const h = vh * s;
      return { x: r.left + (r.width - w) / 2, y: r.top + (r.height - h) / 2, w, h };
    }
    function place(fromScroll) {
      const v = S.video;
      if (!v || !S.active) return;
      if (S.drag) return void hold();
      const r = contentRect(v);
      if (!r) return;
      const he = SITE.player(v);
      const hb = he && he.getBoundingClientRect();
      const host = hb && hb.width > 0 && hb.height > 0 ? { x: hb.left, y: hb.top, w: hb.width, h: hb.height } : null;
      const bars = !!host && (r.w < host.w - 2 || r.h < host.h - 2);
      if (!fromScroll) S.theatre = theatre();

      const F = bars && S.full && !S.theatre && !document.fullscreenElement ? host : r;
      const s = Math.round(Math.max(96, Math.min(220, 0.26 * F.h)));
      const sx = Math.round(s * SX);
      const g = {
        x: Math.round(F.x - sx),
        y: Math.round(F.y - s),
        w: Math.round(F.w + 2 * sx),
        h: Math.round(F.h + s + s * 1.4),
        cx: r.x,
        cy: r.y,
        cw: r.w,
        ch: r.h,
        fx: F.x,
        fy: F.y,
        fw: F.w,
        fh: F.h,
        s,
        sx,
        host,
        bars,
        cont: F !== r,
      };
      const o = S.geo;
      g.view = (S.theatre ? "t" : "n") + (document.fullscreenElement ? "f" : "");
      if (fromScroll && o) {
        g.dcut = o.dcut;
        g.dwr = o.dwr;
      }

      const resized = o && (Math.abs(o.cw - g.cw) > 8 || Math.abs(o.ch - g.ch) > 8);
      const moved = o && !fromScroll && (Math.abs(o.cx - g.cx) > 8 || Math.abs(o.cy - g.cy) > 8);
      S.geo = g;
      if ((resized || moved) && !reduced()) hold();

      if (!fromScroll) {
        const col = SITE.column();
        const cb = col && col.getBoundingClientRect();
        const overlap =
          !!cb &&
          cb.width > 0 &&
          cb.left < r.x + r.w - 2 &&
          cb.right > r.x + 2 &&
          cb.top < r.y + r.h - 2 &&
          cb.bottom > r.y + 2;
        const th = theatre();
        S.chatover = overlap || th;
        S.tchat = (th || SITE.dAlways) && !overlap && !!cb && cb.width > 0 && cb.height > 0;
        classes();
      }
      mount();
      const A = S.cv.A;
      const B = S.cv.B;
      const C = S.cv.C;
      const D = S.dwrap && S.dwrap.parentNode ? S.cv.D : null;
      if (D && !fromScroll) {
        const wr = S.dwrap.getBoundingClientRect();
        g.dwr = { left: wr.left, top: wr.top };
        const x0 = Math.max(g.x, wr.left);
        const x1 = Math.min(g.x + g.w, wr.right);
        g.dcut = x1 > x0 + 1 ? { x: x0 - g.x, w: x1 - x0 } : null;
        S.dPos = "";
      }
      if (B && B.parentNode) {
        B.style.width = g.w + "px";
        B.style.height = g.h + "px";
        B.style.transform = "translate(" + g.x + "px," + g.y + "px)";
      }

      if (fromScroll && D && g.dcut) posD(D, g.dcut.x, g.dcut.w);
      if (A && A.parentNode && !fromScroll) {
        const P = A.parentNode;
        const wr = S.mod ? { left: 0, top: 0 } : P.getBoundingClientRect();
        const sl = S.mod ? 0 : P.scrollLeft || 0;
        const st = S.mod ? 0 : P.scrollTop || 0;
        A.style.width = g.w + "px";
        A.style.height = g.h + "px";
        A.style.transform =
          "translate(" + Math.round(g.x - wr.left + sl) + "px," + Math.round(g.y - wr.top + st) + "px)";
      }
      if (C && C.parentNode && host && !fromScroll) {
        C.style.width = Math.round(host.w) + "px";
        C.style.height = Math.round(host.h) + "px";
      }
    }
    function hold() {
      root().classList.add("cpx-amb-hold");
      clearTimeout(S.holdT);
      S.holdT = setTimeout(() => root().classList.remove("cpx-amb-hold"), HOLD_MS);
    }

    function size(c, w, h) {
      if (c.width !== w || c.height !== h) {
        c.width = w;
        c.height = h;
      }
    }

    function posD(D, x, w) {
      const g = S.geo;
      const wr = g && g.dwr;
      if (!wr) return;
      const key = x + ":" + w + ":" + g.x + ":" + g.y + ":" + g.h + ":" + wr.left + ":" + wr.top;
      if (S.dPos === key) return;
      S.dPos = key;
      D.style.width = Math.round(w) + "px";
      D.style.height = g.h + "px";
      D.style.transform = "translate(" + Math.round(g.x + x - wr.left) + "px," + Math.round(g.y - wr.top) + "px)";
    }

    function glBars(bw, bh, cr, o0, bd, oe) {
      const gl = S.gl.gl;
      gl.disable(gl.SCISSOR_TEST);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      const L = Math.ceil(cr[0]) + 1;
      const R = Math.floor(cr[2]) - 1;
      const T = Math.ceil(cr[1]) + 1;
      const Bm = Math.floor(cr[3]) - 1;
      const strips = [];
      if (L > 0) strips.push([0, 0, Math.min(L, bw), bh]);
      if (R < bw) strips.push([Math.max(0, R), 0, bw - Math.max(0, R), bh]);
      if (T > 0) strips.push([0, Math.max(0, bh - T), bw, Math.min(T, bh)]);
      if (Bm < bh) strips.push([0, 0, bw, bh - Math.max(0, Bm)]);
      gl.enable(gl.SCISSOR_TEST);
      for (const st of strips) {
        gl.scissor(st[0], st[1], st[2], st[3]);
        glField(0, 0, bw, bh, cr, cr, [1, 1, 1], o0, true, bd, oe);
      }
      gl.disable(gl.SCISSOR_TEST);
    }
    function update(now) {
      const v = S.video;
      if (!S.active || !v || v.readyState < 2 || !v.videoWidth) return;
      const t0 = performance.now();
      if (!S.geo) place();
      const g = S.geo;
      if (!g) return;
      const dt = S.last ? (now - S.last) / 1000 : 1;
      const r = res();
      const lv = level();
      const W1 = Math.max(8, Math.round(g.w / r));
      const H1 = Math.max(8, Math.round(g.h / r));
      const bars = !!(g.bars && g.host);
      const W2 = bars ? Math.max(8, Math.round(g.host.w / r)) : 0;
      const H2 = bars ? Math.max(8, Math.round(g.host.h / r)) : 0;
      const fs = !!document.fullscreenElement;
      let A = S.full && !fs && S.cv.A && S.cv.A.parentNode ? S.cv.A : null;
      let B = S.full && !fs && S.cv.B && S.cv.B.parentNode ? S.cv.B : null;
      const C = S.cv.C && S.cv.C.parentNode ? S.cv.C : null;
      const D = S.full && !fs && S.dwrap && S.dwrap.parentNode ? S.cv.D : null;

      if (!A && !B && !D && !(bars && C)) {
        S.last = now;
        pace(now);
        return;
      }
      let ok = false;
      if (S.gl && S.gl.lost) {
        S.gl = ++S.glLost <= 3 ? makeGL() : null;
        if (!S.gl) S.forced2d = true;
        log.info("контекст WebGL потерян — " + (S.gl ? "пересоздан" : "дальше 2D"));
        mount();
        place();
        A = S.full && !fs && S.cv.A && S.cv.A.parentNode ? S.cv.A : null;
        B = S.full && !fs && S.cv.B && S.cv.B.parentNode ? S.cv.B : null;
      }
      if (S.gl && !S.gl.lost) {
        ok = glFrame(dt);
        if (ok) {
          const gc = S.gl.c;

          const onlyD = !A && !B && !!D;
          const cut = onlyD ? g.dcut : null;
          const ox = cut ? cut.x / r : 0;
          const Wp = onlyD ? (cut ? Math.max(1, Math.round(cut.w / r)) : 0) : W1;
          const page = !!(A || B || (D && Wp));
          const Wc = !page ? W2 : onlyD ? Math.max(Wp, bars && C ? W2 : 0) : W1;
          const Hc = !page ? H2 : onlyD ? Math.max(H1, bars && C ? H2 : 0) : H1;
          size(gc, Wc, Hc);
          if (bars && C) {
            const bw = Math.min(W2, Wc);
            const bh = Math.min(H2, Hc);
            const kx = bw / W2;
            const ky = bh / H2;
            const h = g.host;
            const cr = [
              ((g.cx - h.x) / r) * kx,
              ((g.cy - h.y) / r) * ky,
              ((g.cx - h.x + g.cw) / r) * kx,
              ((g.cy - h.y + g.ch) / r) * ky,
            ];

            const o0 = g.cont ? lv.out : lv.fill;
            glBars(bw, bh, cr, o0, [cr[0], cr[1], bw - cr[2], bh - cr[3]], g.cont ? lv.out : lv.fill * 0.5);
            size(C, bw, bh);
            C.ctx.clearRect(0, 0, bw, bh);
            C.ctx.drawImage(gc, 0, Hc - bh, bw, bh, 0, 0, bw, bh);
          } else if (C && C.width !== 1) size(C, 1, 1);
          if (D && !Wp && D.width !== 1) size(D, 1, 1);
          if (page) {
            const cr = [(g.cx - g.x) / r - ox, (g.cy - g.y) / r, (g.cx - g.x + g.cw) / r - ox, (g.cy - g.y + g.ch) / r];
            const dr = [(g.fx - g.x) / r - ox, (g.fy - g.y) / r, (g.fx - g.x + g.fw) / r - ox, (g.fy - g.y + g.fh) / r];
            glField(0, 0, Wp, H1, cr, dr, [g.sx / r, g.s / r, (g.s * 1.4) / r], lv.out, false, [0, 0, 0, 0], 0);
            if (B && (!GECKO || now - S.bAt >= B_GECKO_MS - 4 || B.width !== W1 || B.height !== H1)) {
              S.bAt = now;
              size(B, W1, H1);
              B.ctx.clearRect(0, 0, W1, H1);
              B.ctx.drawImage(gc, 0, Hc - H1, W1, H1, 0, 0, W1, H1);
            }
            if (A && A !== gc) {
              size(A, W1, H1);
              A.ctx.clearRect(0, 0, W1, H1);
              A.ctx.drawImage(gc, 0, Hc - H1, W1, H1, 0, 0, W1, H1);
            }
            if (D && Wp && (!GECKO || now - S.dAt >= B_GECKO_MS - 4 || D.width !== Wp || D.height !== H1)) {
              S.dAt = now;
              size(D, Wp, H1);
              D.ctx.clearRect(0, 0, Wp, H1);
              D.ctx.drawImage(gc, 0, Hc - H1, Wp, H1, 0, 0, Wp, H1);
              posD(D, cut ? cut.x : 0, cut ? cut.w : g.w);
            }
          }
          S.stats.path = "webgl";
        } else {
          S.gl = null;
          S.forced2d = true;
          mount();
          A = S.full && !fs && S.cv.A && S.cv.A.parentNode ? S.cv.A : null;
          B = S.full && !fs && S.cv.B && S.cv.B.parentNode ? S.cv.B : null;
        }
      }
      if (!ok) {
        if (!S.g2) S.g2 = make2D();
        const G = S.g2;
        const p = params();
        const a = 1 - Math.exp(-Math.max(0.001, dt) / p.tau);
        G.x.globalAlpha = S.first ? 1 : Math.max(0.15, a);
        try {
          G.x.drawImage(v, 0, 0, W2D, H2D);
        } catch (_) {
          return stop("кадр не берётся");
        }
        G.x.globalAlpha = 1;
        const fw = Math.max(8, Math.round(g.w / RES_ECO));
        const fh = Math.max(8, Math.round(g.h / RES_ECO));
        const key = fw + "x" + fh + ":" + lv.out;
        if (G.mkey !== key) {
          G.mask = mask2d(fw, fh, g.sx / RES_ECO, g.s / RES_ECO, (g.s * 1.4) / RES_ECO, lv.out);
          G.mkey = key;
        }
        const paint = (L, w, h, msk) => {
          size(L, w, h);
          const x = L.ctx;
          x.globalCompositeOperation = "copy";
          x.filter = "blur(" + Math.max(2, Math.round(BLUR_PX / RES_ECO / 3)) + "px) saturate(150%) brightness(115%)";
          x.drawImage(G.c, 0, 0, w, h);
          x.filter = "none";
          if (msk) {
            x.globalCompositeOperation = "destination-in";
            x.drawImage(msk, 0, 0);
          }
          x.globalCompositeOperation = "source-over";
        };
        for (const L of [A, B, D]) if (L) paint(L, fw, fh, G.mask);
        if (D) posD(D, 0, g.w);
        if (C && bars)
          paint(C, Math.max(8, Math.round(g.host.w / RES_ECO)), Math.max(8, Math.round(g.host.h / RES_ECO)), null);
        S.stats.path = "2d";
      }
      S.first = false;
      S.last = now;
      pace(now);
      S.stats.frames++;
      if (!root().classList.contains("cpx-amb-shown")) show();
      const cost = performance.now() - t0;
      S.costs.push(cost);
      if (S.costs.length > 400) S.costs.shift();
    }

    function schedule() {
      const v = S.video;
      if (!v || !S.active) return;
      if (typeof v.requestVideoFrameCallback === "function") {
        if (!S.vfc) S.vfc = v.requestVideoFrameCallback(onFrame);
      } else if (!S.raf) S.raf = requestAnimationFrame(onRaf);
    }

    function pace(now) {
      const iv = 1000 / params().fps;
      S.next = now - S.next > iv ? now + iv : S.next + iv;
    }
    function due(now) {
      return S.visible && !S.drag && now >= S.next - PACE_SLACK_MS;
    }
    function onFrame(now) {
      S.vfc = 0;
      if (!S.active) return;
      if (due(now)) update(now);
      schedule();
    }
    function onRaf(now) {
      S.raf = 0;
      if (!S.active) return;
      const v = S.video;
      if (v && v.currentTime !== S.lastT && due(now)) {
        S.lastT = v.currentTime;
        update(now);
      }
      schedule();
    }

    function show() {
      requestAnimationFrame(() => S.active && root().classList.add("cpx-amb-shown"));
    }

    const OPEN = { on: false, mo: null, off: null };
    const OVERFLOW = '[data-a-target="overflow-menu"]';
    function syncOpen() {
      if (!OPEN.on) return;
      const ovf = SITE.extras && !!document.querySelector(OVERFLOW);
      for (const el of document.querySelectorAll(SITE.panels))
        el.classList.toggle(
          "cpx-amb-open",
          !!el.querySelector('[aria-expanded="true"]') || (ovf && el.classList.contains("top-nav__menu")),
        );
    }
    function watchOpen(on) {
      if (on === OPEN.on) return;
      OPEN.on = on;
      if (!on) {
        if (OPEN.mo) OPEN.mo.disconnect();
        if (OPEN.off) OPEN.off();
        OPEN.off = null;
        for (const el of document.querySelectorAll(".cpx-amb-open")) el.classList.remove("cpx-amb-open");
        return;
      }
      const sync = CPX.guard("ambient:open", syncOpen);
      OPEN.mo = OPEN.mo || new MutationObserver(sync);
      OPEN.mo.observe(document.body, { subtree: true, attributes: true, attributeFilter: ["aria-expanded"] });
      OPEN.off = SITE.extras
        ? CPX.dom.on(OVERFLOW, (el) => {
            sync();
            CPX.dom.gone(el, sync);
          })
        : null;
      sync();
    }

    function classes() {
      const rc = root().classList;
      const d = dimLevel();
      watchOpen(S.active && S.full && !!SITE.panels);
      rc.toggle("cpx-amb-page", S.active && S.full);
      rc.toggle("cpx-amb-mod", S.active && S.full && S.mod);
      rc.toggle("cpx-amb-dim1", S.active && S.full && d === 1);
      rc.toggle("cpx-amb-dim2", S.active && S.full && d === 2);

      const room = S.active && S.full && (!S.chatover || S.tchat) && chatOn() && SITE.room(SITE.column());
      rc.toggle("cpx-amb-chat", !!room);
      rc.toggle("cpx-amb-tchat", !!room && S.tchat);
      if (room && SITE.extras) clearBands(room);
      else if (bandRoots.length) unbands();
    }

    const LEADER =
      '[class*="marqueeAnimation--"], [class*="bitsLeaderboard"], [class*="channel-leaderboard"], [class*="channelLeaderboard"]';
    const NOT_LEADER = '[class*="community-highlight-stack"], .chat-scrollable-area__message-container, .cpx-chat';

    const NOT_BAND =
      NOT_LEADER +
      ', [class*="community-highlight"], [class*="chat-list"], .chat-input, .chat-room__notifications, .chat-room__viewer-card';
    const bandSeen = new WeakSet();
    const cleared = new WeakMap();
    function mark(el, bg) {
      cleared.set(el, bg);
      el.style.setProperty("--cpx-amb-orig", bg);
      el.classList.add("cpx-amb-clear");
    }
    function clearOne(el) {
      if (bandSeen.has(el)) return;
      bandSeen.add(el);
      const bg = getComputedStyle(el).backgroundColor;
      if (bg === "rgba(0, 0, 0, 0)" || bg === "transparent") return;
      mark(el, bg);
    }

    function panelRgb(bg) {
      const m = /^rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)$/.exec(bg);
      if (!m || (m[4] !== undefined && +m[4] < 0.95)) return null;
      const c = [+m[1], +m[2], +m[3]];
      return Math.max(...c) <= 48 && Math.max(...c) - Math.min(...c) <= 10 ? c : null;
    }
    function panelBg(el) {
      const bg = getComputedStyle(el).backgroundColor;
      return panelRgb(bg) ? bg : "";
    }
    function clearPanel(el) {
      if (
        el.nodeType !== 1 ||
        el.tagName === "BUTTON" ||
        el.classList.contains("cpx-amb-clear") ||
        el.closest(NOT_BAND)
      )
        return;
      const was = cleared.get(el);
      if (was) return mark(el, was);
      const bg = panelBg(el);
      if (!bg) return;
      const r = el.getBoundingClientRect();

      if (r.width >= 12 && r.height >= 12) mark(el, bg);
    }
    const clearTree = (n) => {
      if (n.nodeType !== 1) return;
      clearPanel(n);
      for (const d of n.querySelectorAll("*")) clearPanel(d);
    };
    let bandRoots = [];
    const bandMo = new MutationObserver(
      CPX.guard("ambient:bands", (recs) => {
        for (const r of recs) {
          if (r.type === "childList") r.addedNodes.forEach(clearTree);
          else clearPanel(r.target);
        }
      }),
    );

    function bands(room) {
      const out = [];
      const content = room.querySelector(".chat-room__content");
      if (content) {
        const kids = [...content.children];
        const stop = kids.findIndex((k) => k.matches(NOT_BAND) || !!k.querySelector(NOT_BAND));
        const list = kids.findIndex(
          (k) =>
            k.matches('[class*="chat-list"]') ||
            !!k.querySelector('[class*="chat-list"], .chat-scrollable-area__message-container, .cpx-chat'),
        );
        let end = stop < 0 ? kids.length : stop;
        if (
          list >= 0 &&
          list === end &&
          end > 0 &&
          !kids[end - 1].querySelector(LEADER) &&
          !kids[end - 1].textContent.trim()
        )
          end--;
        for (let i = 0; i < end; i++) out.push(kids[i]);
      }
      for (const e of room.querySelectorAll(LEADER)) {
        if (out.some((r) => r.contains(e))) continue;
        let top = e;
        for (let p = e.parentElement; p && p !== room && !p.querySelector(NOT_LEADER); p = p.parentElement) top = p;
        if (!out.includes(top)) out.push(top);
      }
      return out;
    }
    function clearBands(room) {
      const w = room.getBoundingClientRect().width;
      for (const e of room.querySelectorAll('[class*="community-highlight-stack__scroll-area"]')) {
        for (let p = e.parentElement; p && p !== room; p = p.parentElement) {
          if (p.classList.contains("cpx-amb-clear")) break;
          if (p.getBoundingClientRect().width < w - 2) continue;
          clearOne(p);
        }
      }
      const roots = bands(room);
      if (roots.length !== bandRoots.length || roots.some((r, i) => r !== bandRoots[i])) {
        bandMo.disconnect();
        bandRoots = roots;
        for (const r of roots)
          bandMo.observe(r, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
      }

      roots.forEach(clearTree);
    }
    function unbands() {
      bandMo.disconnect();
      bandRoots = [];
    }

    const MOD_ROOT = ".moderation-view-page";

    const MOD_SKIP =
      ".cpx-own, .cpx-chat, .video-player, .mosaic-preview, .scrollable-area, .chat-scrollable-area__message-container, [class*='chat-list'], [role='dialog'], button, a, input, textarea, img, svg, video, canvas";
    const BASE = [7, 7, 9];
    const gseen = new WeakMap();
    function bgOf(el) {
      const cls = typeof el.className === "string" ? el.className : "";
      const was = gseen.get(el);

      if (was && (was.cls === cls || (was.mark && el.classList.contains(was.mark)))) {
        was.cls = cls;
        return was.bg;
      }
      const bg = getComputedStyle(el).backgroundColor;
      gseen.set(el, { cls, bg, mark: "" });
      return bg;
    }

    const glassOf = (orig, under, pass) =>
      "rgba(" +
      orig
        .map((v, i) => Math.max(0, Math.min(255, Math.round(((v - pass * under[i]) / (1 - pass)) * 100) / 100)))
        .join(", ") +
      ", " +
      (1 - pass) +
      ")";
    function gmark(el, cls, bg, glass) {
      el.style.setProperty("--cpx-amb-orig", bg);
      if (glass) el.style.setProperty("--cpx-amb-glass", glass);
      el.classList.add(...cls);
      const e = gseen.get(el);
      if (e) {
        e.mark = cls[0];
        e.cls = el.className;
      }
    }

    function cardKind(el) {
      const tile = el.closest(".mosaic-window");
      if (tile) {
        if (!chatOn() && tile.querySelector(".chat-room")) return null;
        if (el.matches('[data-a-target="mosaic-panel-header"]'))
          return { pass: 0.4, cls: ["cpx-amb-glass", "cpx-amb-gtext"] };
        if (S.video && tile.contains(S.video)) return { pass: 0.5, cls: ["cpx-amb-glass", "cpx-amb-gtext"] };
        return { pass: 0.2, cls: ["cpx-amb-glass"] };
      }
      if (el.closest(".mod-view-context-bar") || el.querySelector(".mod-view-context-bar"))
        return { pass: 0.2, cls: ["cpx-amb-glass"] };
      return { pass: 0.4, cls: ["cpx-amb-glass", "cpx-amb-gtext", "cpx-amb-gnav"] };
    }
    function modGlass() {
      const page = document.querySelector(MOD_ROOT);
      if (!page) return;
      const walk = (el, card, depth) => {
        for (const ch of el.children) {
          if (ch.matches(MOD_SKIP)) continue;
          const bg = bgOf(ch);
          const rgb = panelRgb(bg);
          if (!rgb) {
            if (depth < (card ? 8 : 24)) walk(ch, card, depth + 1);
            continue;
          }
          const r = ch.getBoundingClientRect();
          if (!card) {
            if (r.width < 12 || r.height < 12) continue;
            const k = cardKind(ch);
            if (!k) continue;
            if (!ch.classList.contains("cpx-amb-glass")) gmark(ch, k.cls, bg, glassOf(rgb, BASE, k.pass));
            walk(ch, { bg, rgb, w: r.width }, 0);
          } else if (r.width >= card.w - 2) {
            if (bg === card.bg) {
              if (!ch.classList.contains("cpx-amb-clear")) gmark(ch, ["cpx-amb-clear"], bg);
              walk(ch, card, depth + 1);
            } else {
              if (!ch.classList.contains("cpx-amb-glass"))
                gmark(ch, ["cpx-amb-glass"], bg, glassOf(rgb, card.rgb, 0.5));
              walk(ch, { bg, rgb, w: r.width }, 0);
            }
          }
        }
      };
      walk(page, null, 0);
    }

    function unglass() {
      const page = document.querySelector(MOD_ROOT);
      if (!page) return;
      for (const el of page.querySelectorAll(".cpx-amb-glass, .cpx-amb-clear")) {
        el.classList.remove("cpx-amb-glass", "cpx-amb-clear", "cpx-amb-gtext", "cpx-amb-gnav");
        const e = gseen.get(el);
        if (e) {
          e.mark = "";
          e.cls = el.className;
        }
      }
    }

    function watchTiles() {
      const root = document.querySelector(".mosaic-root");
      if (!root || root === S.tileRoot) return;
      if (S.tileMo) S.tileMo.disconnect();
      S.tileRoot = root;
      S.tileMo = new MutationObserver(onTiles);
      S.tileMo.observe(root, { childList: true });
      for (const t of root.children) S.tileMo.observe(t, { attributes: true, attributeFilter: ["style"] });
    }
    const onTiles = CPX.guard("ambient:tiles", (recs) => {
      if (!S.active || !S.tileMo) return;
      for (const r of recs)
        if (r.type === "childList")
          r.addedNodes.forEach(
            (n) => n.nodeType === 1 && S.tileMo.observe(n, { attributes: true, attributeFilter: ["style"] }),
          );
      place();
    });

    const onScroll = (e) => {
      if (S.active && !S.mod && (e.target === document || e.target.contains?.(S.video))) place(true);
    };
    const onResize = () => S.active && place(!S.mod);
    const onEnd = () => stop("видео кончилось");
    const onNew = () => {
      S.first = true;
    };
    const onSize = () => {
      S.first = true;
      place();
    };
    function start(v, full, mod) {
      if (S.active && S.video === v && S.full === full && S.mod === mod) return;
      stop("restart", true);
      S.video = v;
      S.full = full;
      S.mod = mod;
      S.active = true;
      S.first = true;
      S.last = 0;
      S.next = 0;
      S.geo = null;
      S.costs = [];
      if (!S.gl && !S.forced2d) S.gl = makeGL();
      S.eco = modeKey() === "eco";
      mount();
      classes();
      if (S.mod && S.full) {
        modGlass();
        watchTiles();
      }
      S.ro = new ResizeObserver(() => place());
      S.ro.observe(v);
      const host = SITE.player(v);
      if (host) S.ro.observe(host);
      if (typeof IntersectionObserver === "function") {
        S.io = new IntersectionObserver((es) => (S.visible = es.some((e) => e.isIntersecting)));
        S.io.observe(v);
      }
      document.addEventListener("scroll", onScroll, { capture: true, passive: true });
      window.addEventListener("resize", onResize, { passive: true });
      v.addEventListener("ended", onEnd);
      v.addEventListener("emptied", onEnd);
      v.addEventListener("loadeddata", onNew);
      v.addEventListener("seeked", onNew);
      v.addEventListener("resize", onSize);
      place();
      schedule();
      log.debug("подсветка включена:", full ? "страница и плеер" : "только полосы плеера", S.eco ? "(экономно)" : "");
    }
    function stop(why, quick) {
      if (!S.active && !S.video) return;
      S.active = false;
      const v = S.video;
      if (v) {
        if (S.vfc && typeof v.cancelVideoFrameCallback === "function") v.cancelVideoFrameCallback(S.vfc);
        v.removeEventListener("ended", onEnd);
        v.removeEventListener("emptied", onEnd);
        v.removeEventListener("loadeddata", onNew);
        v.removeEventListener("seeked", onNew);
        v.removeEventListener("resize", onSize);
      }
      S.vfc = 0;
      if (S.raf) cancelAnimationFrame(S.raf);
      S.raf = 0;
      if (S.ro) S.ro.disconnect();
      if (S.io) S.io.disconnect();
      S.ro = S.io = null;
      if (S.tileMo) S.tileMo.disconnect();
      S.tileMo = S.tileRoot = null;
      document.removeEventListener("scroll", onScroll, { capture: true });
      window.removeEventListener("resize", onResize);
      S.video = null;
      S.geo = null;
      S.chatover = false;
      S.tchat = false;
      S.visible = true;
      root().classList.remove("cpx-amb-shown");
      const done = () => {
        if (S.active) return;
        classes();
        unmount();
        if (!S.want) release();
      };
      if (quick) done();
      else setTimeout(done, why === "видео кончилось" ? 800 : FADE_MS);
      if (why !== "restart") log.debug("подсветка выключена:", why);
    }

    function stale() {
      const g = S.geo;
      const r = g && S.video && !document.fullscreenElement ? contentRect(S.video) : null;
      if (!r) return false;
      if (Math.abs(r.x - g.cx) > 2 || Math.abs(r.y - g.cy) > 2) return true;
      const col = SITE.column();
      const cb = col && col.getBoundingClientRect();
      const overlap =
        !!cb &&
        cb.width > 0 &&
        cb.left < r.x + r.w - 2 &&
        cb.right > r.x + 2 &&
        cb.top < r.y + r.h - 2 &&
        cb.bottom > r.y + 2;
      return (overlap || theatre()) !== S.chatover;
    }

    function check() {
      const w = S.want && !forced() ? SITE.when() : null;
      const mod = !!(w && w.mod);
      let v = w && w.video;

      if (v && document.pictureInPictureElement === v) v = null;
      const same = S.active && v && v === S.video && v.isConnected && v.videoWidth > 0;
      if (!same && (!v || !v.isConnected || !(v.videoWidth > 0) || v.readyState < 2)) {
        if (S.active) stop(!S.want ? "выключена" : "нет видео");
        return;
      }
      const full = !!w.full;
      if (!S.active || S.video !== v || S.full !== full || S.mod !== mod) start(v, full, mod);
      else if (S.mod && S.full) {
        if ((S.cv.C && !S.cv.C.isConnected) || (S.cv.A && !S.cv.A.isConnected)) {
          mount();
          place();
        }
        modGlass();
        watchTiles();
      } else if ((S.cv.C && !S.cv.C.isConnected) || (S.full && S.cv.A && !S.cv.A.isConnected)) {
        mount();
        place();
      } else if (S.full && S.tchat && chatOn() && !(S.dwrap && S.dwrap.isConnected) && SITE.room(SITE.column())) {
        mount();
        place();
      } else if (stale()) place();
      classes();
    }

    const GROUP = ".video-player__default-player .player-controls__right-control-group";
    const ICON_ON =
      '<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" focusable="false" shape-rendering="crispEdges"><path fill="currentColor" d="M4 5h12v2H4zM4 13h12v2H4zM4 7h2v6H4zM14 7h2v6h-2z"/><path fill="#c9bff5" d="M0 2h2v2H0zM18 2h2v2h-2zM0 16h2v2H0zM18 16h2v2h-2zM0 9h2v2H0zM18 9h2v2h-2zM9 0h2v2H9zM9 18h2v2H9z"/></svg>';
    const ICON_OFF =
      '<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" focusable="false" shape-rendering="crispEdges"><path fill="currentColor" d="M4 5h12v2H4zM4 13h12v2H4zM4 7h2v6H4zM14 7h2v6h-2z"/></svg>';
    const Bt = { wrap: null, btn: null };
    const childOf = (group, el) => {
      while (el && el.parentElement !== group) el = el.parentElement;
      return el || null;
    };
    function makeButton(group) {
      const fs =
        group.querySelector('[data-a-target="player-fullscreen-button"]') ||
        [...group.querySelectorAll("button")].pop();
      const model = childOf(group, fs);
      if (!model || model.classList.contains("cpx-own")) return null;
      const wrap = model.cloneNode(true);
      const btn = wrap.querySelector("button");
      const svg = btn && btn.querySelector("svg");
      if (!btn || !svg) return null;
      for (const a of ["data-a-target", "aria-haspopup", "aria-pressed", "aria-expanded", "title"])
        btn.removeAttribute(a);
      wrap.classList.add("cpx-own", "cpx-ambb");
      btn.classList.add("cpx-ambb__btn");
      btn.type = "button";
      svg.replaceWith(CPX.el.trusted(ICON_ON));
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const on = !lit();

        if (!reduced() && !CPX.mz.off()) {
          root().classList.add(on ? "cpx-amb-pxin" : "cpx-amb-pxout");
          setTimeout(() => root().classList.remove("cpx-amb-pxin", "cpx-amb-pxout"), on ? 360 : 760);
        }
        const apply = () => CPX.settings.set("player.ambient", on);
        if (on) apply();
        else setTimeout(apply, reduced() || CPX.mz.off() ? 0 : 300);
      });
      btn.addEventListener("dblclick", (e) => e.stopPropagation());
      btn.addEventListener("mouseenter", tipShow);
      btn.addEventListener("mouseleave", tipHide);
      btn.addEventListener("blur", tipHide);
      Bt.btn = btn;
      paintButton();
      return wrap;
    }
    const lit = () => S.want;
    function paintButton() {
      if (!Bt.btn) return;
      const svg = Bt.btn.querySelector("svg");
      if (svg) svg.replaceWith(CPX.el.trusted(lit() ? ICON_ON : ICON_OFF));
      Bt.btn.setAttribute("aria-label", CPX.t(lit() ? "amb.on" : "amb.off"));
      Bt.btn.setAttribute("aria-pressed", lit() ? "true" : "false");
      if (Bt.btn.matches(":hover")) tipShow();
    }
    const tipShow = () =>
      Bt.btn &&
      CPX.ui &&
      CPX.ui.tip &&
      CPX.ui.tip.show(Bt.btn, CPX.t(lit() ? "amb.on" : "amb.off"), { side: "top", delay: 150 });
    const tipHide = () => CPX.ui && CPX.ui.tip && CPX.ui.tip.hide();
    function placeButton(group) {
      if (CPX.settings.get("player.ambientButton") === false) {
        if (Bt.wrap) Bt.wrap.remove();
        return;
      }
      group = group || document.querySelector(GROUP);
      if (!group || window.top !== window) return;
      if (!Bt.wrap) Bt.wrap = makeButton(group);
      if (!Bt.wrap) return;
      const was = Bt.wrap.isConnected;
      const before =
        childOf(group, group.querySelector('button[aria-label*="alt+t" i]')) ||
        childOf(group, group.querySelector('[data-a-target="player-fullscreen-button"]'));
      if (Bt.wrap.parentElement !== group || Bt.wrap.nextElementSibling !== before)
        group.insertBefore(Bt.wrap, before && before.parentElement === group ? before : null);
      if (!was)
        CPX.dom.gone(Bt.wrap, () =>
          setTimeout(
            CPX.guard("ambient:place", () => placeButton()),
            50,
          ),
        );
    }

    CPX.boot.add(
      "player:ambient",
      () => {
        if (window.top !== window) return;
        SITE = CPX.ambientSite || TWITCH;
        S.want = CPX.settings.get("player.ambient") !== false;
        CPX.settings.on("player.ambient", (v) => {
          S.want = v !== false;
          paintButton();
          check();
        });
        CPX.settings.on("player.ambientDim", () => {
          classes();
          if (S.active) {
            mount();
            place();
          }
        });

        CPX.settings.on("player.ambientResponse", () => {
          S.last = 0;
          S.next = 0;
          const eco = modeKey() === "eco";
          if (eco === S.eco) return;
          S.eco = eco;
          if (S.active) {
            mount();
            place();
          }
        });
        CPX.settings.on("player.ambientButton", () => placeButton());

        CPX.settings.on("player.ambientChat", () => {
          if (S.active && S.mod && S.full) {
            unglass();
            modGlass();
          }
          classes();
          if (S.active) {
            mount();
            place();
          }
        });
        CPX.settings.on("general.lang", paintButton);

        if (CPX.chatWidth)
          CPX.chatWidth.ev.on("drag", (on) => {
            S.drag = on;
            if (!on && S.active) place();
          });

        const undrag = () => root().classList.remove("cpx-amb-drag");
        document.addEventListener(
          "dragstart",
          (e) =>
            S.mod &&
            e.target instanceof Element &&
            e.target.closest(".mosaic-window-toolbar") &&
            root().classList.add("cpx-amb-drag"),
          true,
        );
        document.addEventListener("dragend", undrag, true);
        document.addEventListener("drop", undrag, true);
        if (SITE.extras) {
          CPX.route.on(() => {
            if (S.active) stop("смена страницы");
            setTimeout(check, 300);
          });
          CPX.dom.on(GROUP, (g) => placeButton(g));
        }

        let wasDark = isDark();
        new MutationObserver(() => {
          if (isDark() === wasDark) return;
          wasDark = isDark();
          check();
        }).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

        setInterval(check, 1000);
        check();
      },
      74,
    );

    CPX.diag.add("ambient", () => {
      const sorted = S.costs.slice().sort((a, b) => a - b);
      return {
        site: SITE.name,
        want: S.want,
        active: S.active,
        full: S.full,
        mode: modeKey(),
        eco: S.eco,
        path: S.stats.path,
        renderer: S.stats.renderer.slice(0, 60),
        frames: S.stats.frames,
        p95ms: sorted.length ? +sorted[Math.floor(sorted.length * 0.95)].toFixed(2) : 0,
        geo: S.geo && { w: S.geo.w, h: S.geo.h, bars: !!S.geo.bars },
      };
    });

    const api = {};
    api.state = () => ({
      want: S.want,
      active: S.active,
      full: S.full,
      eco: S.eco,
      path: S.stats.path,
      frames: S.stats.frames,
      geo: S.geo ? Object.assign({}, S.geo, { host: undefined }) : null,
      renderer: S.stats.renderer,
    });

    return api;
  })();
}
