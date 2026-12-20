export default function mainGql(CPX) {
  CPX.gql = (() => {
    const log = CPX.log("gql");

    CPX.i18n.add({
      ru: {
        "gql.err.no-apollo": "Twitch ещё не загрузился — попробуйте через пару секунд",
        "gql.err.parse": "Ошибка в запросе к Twitch (это ошибка расширения)",
        "gql.err.network": "Twitch не отвечает — проверьте интернет",
        "gql.err.timeout": "Twitch долго не отвечает — попробуйте ещё раз",
        "gql.err.graphql": "Twitch отклонил запрос: {msg}",
        "gql.err.mutation": "Twitch не выполнил действие: {msg}",
      },
      en: {
        "gql.err.no-apollo": "Twitch is still loading — try again in a moment",
        "gql.err.parse": "Invalid request to Twitch (an extension bug)",
        "gql.err.network": "Twitch is not responding — check your connection",
        "gql.err.timeout": "Twitch is taking too long — please try again",
        "gql.err.graphql": "Twitch rejected the request: {msg}",
        "gql.err.mutation": "Twitch did not perform the action: {msg}",
      },
    });

    function gqlError(code, message, extra) {
      return Object.assign(new Error(message), { cpxGql: true, code, errors: [] }, extra || {});
    }

    const PUNCT = new Set(["!", "$", "&", "(", ")", "[", "]", "{", "}", ":", "=", "@", "|"]);
    const NAME_START = /[_A-Za-z]/;
    const NAME_RE = /[_A-Za-z][_0-9A-Za-z]*/y;
    const NUM_RE = /-?(?:0|[1-9][0-9]*)(\.[0-9]+)?([eE][+-]?[0-9]+)?/y;

    function where(src, pos) {
      const before = src.slice(0, pos);
      const line = before.split("\n").length;
      const col = pos - before.lastIndexOf("\n");
      return line + ":" + col;
    }

    function syntax(msg, src, pos) {
      return gqlError("parse", "GraphQL: " + msg + " (" + where(src, pos) + ")");
    }

    function dedentBlock(raw) {
      const lines = raw.split(/\r\n|[\n\r]/g);
      const indentOf = (l) => {
        let i = 0;
        while (i < l.length && (l[i] === " " || l[i] === "\t")) i++;
        return i;
      };
      let common = null;
      for (let i = 1; i < lines.length; i++) {
        const ind = indentOf(lines[i]);
        if (ind === lines[i].length) continue;
        if (common === null || ind < common) common = ind;
      }
      if (common) for (let i = 1; i < lines.length; i++) lines[i] = lines[i].slice(common);
      const blank = (l) => indentOf(l) === l.length;
      while (lines.length && blank(lines[0])) lines.shift();
      while (lines.length && blank(lines[lines.length - 1])) lines.pop();
      return lines.join("\n");
    }

    const ESC = { '"': '"', "\\": "\\", "/": "/", b: "\b", f: "\f", n: "\n", r: "\r", t: "\t" };

    function tokenize(src) {
      const toks = [];
      const n = src.length;
      let i = 0;
      while (i < n) {
        const ch = src[i];
        const code = src.charCodeAt(i);

        if (code === 32 || code === 9 || code === 10 || code === 13 || code === 44 || code === 0xfeff) {
          i++;
          continue;
        }
        if (ch === "#") {
          while (i < n && src[i] !== "\n" && src[i] !== "\r") i++;
          continue;
        }
        if (ch === "." && src.startsWith("...", i)) {
          toks.push({ k: "p", v: "...", pos: i });
          i += 3;
          continue;
        }
        if (PUNCT.has(ch)) {
          toks.push({ k: "p", v: ch, pos: i });
          i++;
          continue;
        }
        if (NAME_START.test(ch)) {
          NAME_RE.lastIndex = i;
          const m = NAME_RE.exec(src);
          toks.push({ k: "name", v: m[0], pos: i });
          i += m[0].length;
          continue;
        }
        if (ch === "-" || (code >= 48 && code <= 57)) {
          NUM_RE.lastIndex = i;
          const m = NUM_RE.exec(src);
          if (!m) throw syntax("неверное число", src, i);
          const end = i + m[0].length;
          if (end < n && /[._A-Za-z0-9]/.test(src[end])) throw syntax("неверное число", src, i);
          toks.push({ k: m[1] || m[2] ? "float" : "int", v: m[0], pos: i });
          i = end;
          continue;
        }
        if (ch === '"') {
          if (src.startsWith('"""', i)) {
            let j = i + 3;
            let raw = "";
            for (;;) {
              if (j >= n) throw syntax("незакрытая блочная строка", src, i);
              if (src.startsWith('\\"""', j)) {
                raw += '"""';
                j += 4;
              } else if (src.startsWith('"""', j)) {
                j += 3;
                break;
              } else raw += src[j++];
            }
            toks.push({ k: "block", v: dedentBlock(raw), pos: i });
            i = j;
            continue;
          }
          let j = i + 1;
          let out = "";
          for (;;) {
            if (j >= n || src[j] === "\n" || src[j] === "\r") throw syntax("незакрытая строка", src, i);
            const c = src[j];
            if (c === '"') {
              j++;
              break;
            }
            if (c !== "\\") {
              out += c;
              j++;
              continue;
            }
            const e = src[j + 1];
            if (e in ESC) {
              out += ESC[e];
              j += 2;
            } else if (e === "u") {
              const braced = src[j + 2] === "{";
              const close = braced ? src.indexOf("}", j + 3) : -1;
              const hex = braced ? (close > 0 ? src.slice(j + 3, close) : "") : src.slice(j + 2, j + 6);
              const len = braced ? close - j + 1 : 6;
              if (!(braced ? /^[0-9a-fA-F]{1,6}$/ : /^[0-9a-fA-F]{4}$/).test(hex))
                throw syntax("неверная последовательность \\u", src, j);
              const cp = parseInt(hex, 16);
              if (cp > 0x10ffff) throw syntax("неверная последовательность \\u", src, j);
              out += String.fromCodePoint(cp);
              j += len;
            } else throw syntax("неверная последовательность \\" + (e || ""), src, j);
          }
          toks.push({ k: "string", v: out, pos: i });
          i = j;
          continue;
        }
        throw syntax("неожиданный символ «" + ch + "»", src, i);
      }
      toks.push({ k: "eof", v: "", pos: n });
      return toks;
    }

    function parseDocument(src) {
      const t = tokenize(src);
      let p = 0;

      const describe = (tok) => (tok.k === "eof" ? "конец текста" : "«" + tok.v + "»");
      const fail = (msg) => {
        throw syntax(msg + ", а найдено " + describe(t[p]), src, t[p].pos);
      };
      const isP = (v) => t[p].k === "p" && t[p].v === v;
      const isName = (v) => t[p].k === "name" && (v === undefined || t[p].v === v);
      const expectP = (v) => {
        if (!isP(v)) fail("ожидалось «" + v + "»");
        p++;
      };
      const name = () => {
        if (t[p].k !== "name") fail("ожидалось имя");
        return { kind: "Name", value: t[p++].v };
      };

      function document() {
        const definitions = [];
        do definitions.push(definition());
        while (t[p].k !== "eof");
        return { kind: "Document", definitions };
      }

      function definition() {
        if (isP("{")) {
          return {
            kind: "OperationDefinition",
            operation: "query",
            name: undefined,
            variableDefinitions: [],
            directives: [],
            selectionSet: selectionSet(),
          };
        }
        if (isName("query") || isName("mutation") || isName("subscription")) {
          const operation = t[p++].v;
          const nm = isName() ? name() : undefined;
          const variableDefinitions = varDefs();
          const dirs = directives(false);
          return {
            kind: "OperationDefinition",
            operation,
            name: nm,
            variableDefinitions,
            directives: dirs,
            selectionSet: selectionSet(),
          };
        }
        if (isName("fragment")) {
          p++;
          const nm = fragmentName();
          if (!isName("on")) fail("ожидалось «on»");
          p++;
          const typeCondition = namedType();
          const dirs = directives(false);
          return {
            kind: "FragmentDefinition",
            name: nm,
            typeCondition,
            directives: dirs,
            selectionSet: selectionSet(),
          };
        }
        fail("ожидалось query, mutation, fragment или «{»");
      }

      function fragmentName() {
        if (isName("on")) fail("имя фрагмента не может быть «on»");
        return name();
      }

      function varDefs() {
        const out = [];
        if (!isP("(")) return out;
        p++;
        do {
          expectP("$");
          const variable = { kind: "Variable", name: name() };
          expectP(":");
          const type = typeRef();
          let defaultValue;
          if (isP("=")) {
            p++;
            defaultValue = value(true);
          }
          out.push({ kind: "VariableDefinition", variable, type, defaultValue, directives: directives(true) });
        } while (!isP(")"));
        p++;
        return out;
      }

      function typeRef() {
        let type;
        if (isP("[")) {
          p++;
          const inner = typeRef();
          expectP("]");
          type = { kind: "ListType", type: inner };
        } else type = namedType();
        if (isP("!")) {
          p++;
          return { kind: "NonNullType", type };
        }
        return type;
      }

      function namedType() {
        return { kind: "NamedType", name: name() };
      }

      function selectionSet() {
        expectP("{");
        const selections = [];
        do selections.push(selection());
        while (!isP("}"));
        p++;
        return { kind: "SelectionSet", selections };
      }

      function selection() {
        if (isP("...")) {
          p++;
          if (isName() && !isName("on")) return { kind: "FragmentSpread", name: name(), directives: directives(false) };
          let typeCondition;
          if (isName("on")) {
            p++;
            typeCondition = namedType();
          }
          const dirs = directives(false);
          return { kind: "InlineFragment", typeCondition, directives: dirs, selectionSet: selectionSet() };
        }
        const first = name();
        let alias;
        let nm = first;
        if (isP(":")) {
          p++;
          alias = first;
          nm = name();
        }
        const field = {
          kind: "Field",
          alias,
          name: nm,
          arguments: args(false),
          directives: directives(false),
          selectionSet: undefined,
        };
        if (isP("{")) field.selectionSet = selectionSet();
        return field;
      }

      function args(isConst) {
        const out = [];
        if (!isP("(")) return out;
        p++;
        do {
          const nm = name();
          expectP(":");
          out.push({ kind: "Argument", name: nm, value: value(isConst) });
        } while (!isP(")"));
        p++;
        return out;
      }

      function directives(isConst) {
        const out = [];
        while (isP("@")) {
          p++;
          out.push({ kind: "Directive", name: name(), arguments: args(isConst) });
        }
        return out;
      }

      function value(isConst) {
        const tok = t[p];
        switch (tok.k) {
          case "p":
            if (tok.v === "[") {
              p++;
              const values = [];
              while (!isP("]")) values.push(value(isConst));
              p++;
              return { kind: "ListValue", values };
            }
            if (tok.v === "{") {
              p++;
              const fields = [];
              while (!isP("}")) {
                const nm = name();
                expectP(":");
                fields.push({ kind: "ObjectField", name: nm, value: value(isConst) });
              }
              p++;
              return { kind: "ObjectValue", fields };
            }
            if (tok.v === "$") {
              if (isConst) fail("переменная недопустима в постоянном значении");
              p++;
              return { kind: "Variable", name: name() };
            }
            break;
          case "int":
            p++;
            return { kind: "IntValue", value: tok.v };
          case "float":
            p++;
            return { kind: "FloatValue", value: tok.v };
          case "string":
            p++;
            return { kind: "StringValue", value: tok.v, block: false };
          case "block":
            p++;
            return { kind: "StringValue", value: tok.v, block: true };
          case "name":
            p++;
            if (tok.v === "true" || tok.v === "false") return { kind: "BooleanValue", value: tok.v === "true" };
            if (tok.v === "null") return { kind: "NullValue" };
            return { kind: "EnumValue", value: tok.v };
        }
        fail("ожидалось значение");
      }

      return document();
    }

    function tidy(doc) {
      const ops = doc.definitions.filter((d) => d.kind === "OperationDefinition");
      if (ops.length !== 1)
        throw gqlError("parse", "GraphQL: в документе должна быть ровно одна операция (найдено " + ops.length + ")");
      const frags = new Map();
      for (const d of doc.definitions)
        if (d.kind === "FragmentDefinition" && !frags.has(d.name.value)) frags.set(d.name.value, d);
      const used = new Set();
      const walk = (node) => {
        if (!node || typeof node !== "object") return;
        if (Array.isArray(node)) return node.forEach(walk);
        if (node.kind === "FragmentSpread") {
          const nm = node.name.value;
          if (!frags.has(nm)) throw gqlError("parse", "GraphQL: фрагмент «" + nm + "» не описан");
          if (!used.has(nm)) {
            used.add(nm);
            walk(frags.get(nm).selectionSet);
          }
          return;
        }
        if (node.selectionSet) walk(node.selectionSet);
        if (node.selections) walk(node.selections);
      };
      walk(ops[0]);
      return { kind: "Document", definitions: [ops[0], ...[...frags.values()].filter((f) => used.has(f.name.value))] };
    }

    const cache = new CPX.LRU(200);

    function parse(text) {
      if (typeof text !== "string" || !text.trim()) throw gqlError("parse", "GraphQL: пустой документ");
      let doc = cache.get(text);
      if (!doc) {
        doc = tidy(parseDocument(text));
        cache.set(text, doc);
      }
      return doc;
    }

    const FIELD_GONE_RE = /Field "([^"]+)" is not defined by type "([^"]+)"/;
    const VAR_RE = /Variable "\$([_A-Za-z][_0-9A-Za-z]*)"/;
    const POLICIES = new Set(["no-cache", "network-only", "cache-first"]);

    function errorList(arr) {
      return (Array.isArray(arr) ? arr : [])
        .map((e) => ({
          message: String((e && e.message) || e || "").slice(0, 500),
          path: e && Array.isArray(e.path) ? e.path.slice(0, 10) : undefined,
        }))
        .filter((e) => e.message);
    }

    function normalize(e) {
      if (e && e.cpxGql) return e;
      const errors = errorList(e && e.graphQLErrors);
      const ne = e && e.networkError;
      if (ne && ne.result && Array.isArray(ne.result.errors)) errors.push(...errorList(ne.result.errors));
      if (errors.length) return gqlError("graphql", errors[0].message, { errors });
      return gqlError("network", String((ne && ne.message) || (e && e.message) || "сеть"), {
        status: ne && ne.statusCode,
      });
    }

    function withTimeout(promise, ms) {
      let timer;
      return Promise.race([
        promise,
        new Promise((_, rej) => {
          timer = setTimeout(
            () => rej(gqlError("timeout", "GraphQL: нет ответа Twitch за " + Math.round(ms / 1000) + " с")),
            ms,
          );
        }),
      ]).finally(() => clearTimeout(timer));
    }

    function clone(v) {
      return v == null ? {} : JSON.parse(JSON.stringify(v));
    }

    function dropField(vars, varName, field) {
      let removed = false;
      const walk = (o, depth) => {
        if (!o || typeof o !== "object" || depth > 8) return;
        if (Array.isArray(o)) return o.forEach((x) => walk(x, depth + 1));
        if (Object.prototype.hasOwnProperty.call(o, field)) {
          delete o[field];
          removed = true;
        }
        for (const k in o) walk(o[k], depth + 1);
      };
      if (varName && vars[varName] && typeof vars[varName] === "object") walk(vars[varName], 0);
      else for (const k in vars) walk(vars[k], 0);
      return removed;
    }

    function mutationError(data) {
      if (!data || typeof data !== "object") return null;
      for (const field in data) {
        const v = data[field];
        const err = v && typeof v === "object" ? v.error : null;
        if (err && typeof err === "object" && err.code) return { field, code: String(err.code), error: err };
      }
      return null;
    }

    async function run(kind, text, variables, opts) {
      opts = opts || {};
      const doc = parse(text);
      const op = doc.definitions[0].operation;
      if (kind === "mutate" && op !== "mutation")
        throw gqlError("parse", "GraphQL: CPX.gql.mutate ждёт мутацию, а дано " + op);
      if (kind === "query" && op !== "query")
        throw gqlError("parse", "GraphQL: CPX.gql.query ждёт запрос, а дано " + op);
      const client = CPX.twitch.apollo();
      if (!client) throw gqlError("no-apollo", "GraphQL: Apollo страницы Twitch не найден");
      const vars = clone(variables);
      const timeout = Math.min(Math.max(Number(opts.timeout) || 20000, 1000), 60000);
      const fetchPolicy = POLICIES.has(opts.fetchPolicy) ? opts.fetchPolicy : "no-cache";
      const opName = (doc.definitions[0].name && doc.definitions[0].name.value) || "(без имени)";

      for (let attempt = 0; ; attempt++) {
        let res = null;
        let err = null;
        try {
          const call =
            kind === "query"
              ? client.query({ query: doc, variables: vars, fetchPolicy, errorPolicy: "all" })
              : client.mutate({ mutation: doc, variables: vars, fetchPolicy: "no-cache", errorPolicy: "all" });
          res = await withTimeout(call, timeout);
        } catch (e) {
          err = normalize(e);
        }
        const data = (res && res.data) || null;
        if (!err && res && Array.isArray(res.errors) && res.errors.length) {
          const errors = errorList(res.errors);
          if (!(opts.allowPartial && data))
            err = gqlError("graphql", errors[0] ? errors[0].message : "ошибка GraphQL", { errors, data });
        }
        if (err) {
          const hit =
            err.code === "graphql"
              ? err.errors.map((e) => FIELD_GONE_RE.exec(e.message) && e.message).find(Boolean)
              : null;
          if (hit && attempt < 3) {
            const field = FIELD_GONE_RE.exec(hit)[1];
            const vm = VAR_RE.exec(hit);
            if (dropField(vars, vm && vm[1], field)) {
              log.warn(opName + ": Twitch больше не знает поле «" + field + "» — повторяем без него");
              continue;
            }
          }
          throw err;
        }
        if (kind === "mutate") {
          const me = mutationError(data);
          if (me) throw gqlError("mutation", opName + ": " + me.code, { mutationCode: me.code, field: me.field, data });
        }
        return data;
      }
    }

    function describe(err) {
      const code = (err && err.code) || "network";
      const msg =
        (err && (err.mutationCode || (err.errors && err.errors[0] && err.errors[0].message) || err.message)) || "";
      return CPX.t(
        "gql.err." +
          (code in { "no-apollo": 1, parse: 1, network: 1, timeout: 1, graphql: 1, mutation: 1 } ? code : "network"),
        { msg },
      );
    }

    CPX.diag.add("gql", () => ({ apollo: !!CPX.twitch.apollo(), cached: cache.size }));

    return {
      parse,
      query: (text, variables, opts) => run("query", text, variables, opts),
      mutate: (text, variables, opts) => run("mutate", text, variables, opts),
      describe,
    };
  })();
}
