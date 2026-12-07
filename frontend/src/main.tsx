import React, {
  useEffect,
  useState,
  useRef,
  createContext,
  useContext,
  useCallback,
} from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Link,
  NavLink,
  Routes,
  Route,
  Navigate,
  useParams,
  useNavigate,
  useSearchParams,
  useLocation,
} from "react-router-dom";
import "./styles.css";
import "./learning.css";
import { LangProvider, LANGS, LANG_LABELS, LANG_NAMES, tNow, translateServer, useLang, useT } from "./i18n";
import type { Key, Lang, Translate } from "./i18n";
type Row = Record<string, any>;
// Set by <SessionWatcher>: called when a signed-in request gets 401 (AUTH-GAP-6).
let onSessionExpired: (() => void) | null = null;
// The login form and the first "/me" check expect 401, it is not an expired session.
const expectsAnonymous = (path: string, method: string) =>
  path.startsWith("/auth/") || (path === "/me" && method === "GET");
async function api(path: string, method = "GET", body?: unknown) {
  const r = await fetch("/api" + path, {
    method,
    credentials: "same-origin",
    keepalive: path.endsWith("/watch"),
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const d = await r
    .json()
    .catch(() => ({ detail: tNow("api.badResponse") }));
  if (r.status === 401 && !expectsAnonymous(path, method)) onSessionExpired?.();
  if (!r.ok) throw Error(errorText(d.detail));
  return d;
}
// Known Russian server messages are translated; validation arrays carrying one
// of them (e.g. "Value error, ...") show it, other arrays get the generic text.
function errorText(detail: unknown): string {
  if (typeof detail === "string") return translateServer(detail);
  if (Array.isArray(detail)) {
    for (const item of detail) {
      const msg = typeof item?.msg === "string" ? item.msg.replace(/^Value error, /, "") : "";
      const shown = msg && translateServer(msg);
      if (shown && shown !== msg) return shown;
    }
  }
  return tNow("api.checkFields");
}
function useLoad(path: string | null) {
  const [data, setData] = useState<any>(null),
    [error, setError] = useState(""),
    [v, setV] = useState(0);
  useEffect(() => {
    let active = true;
    if (!path) {
      setData(null);
      setError("");
      return;
    }
    setData(null);
    setError("");
    api(path)
      .then((d) => {
        if (active) setData(d);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [path, v]);
  return { data, error, reload: () => setV((x) => x + 1) };
}
const UserContext = createContext<Row | null>(null);
function Heading({ title, text = "" }: { title: string; text?: string }) {
  const t = useT();
  return (
    <div className="page-heading">
      <span className="eyebrow">{t("eyebrow")}</span>
      <h1>{title}</h1>
      <p>{text}</p>
    </div>
  );
}
function State({ data, error }: { data: any; error: string }) {
  const t = useT();
  return error ? (
    <p className="notice" role="alert">
      {error}
    </p>
  ) : data === null ? (
    <p role="status">{t("loading")}</p>
  ) : null;
}
function DateText({ value }: { value: any }) {
  const { t, locale } = useLang();
  return (
    <>{value ? new Date(value).toLocaleString(locale) : t("noActivity")}</>
  );
}
function Progress({ p }: { p: Row }) {
  const t = useT();
  return (
    <>
      <strong>
        {t("progress.lessons", { completed: p.completed, total: p.total, percent: p.percent })}
      </strong>
      <progress value={p.percent} max={100} />
      {p.demo && <small className="pill">{t("demoMetrics")}</small>}
    </>
  );
}
function Denied() {
  const { pathname, search } = useLocation();
  const t = useT();
  return (
    <section className="panel">
      <h2>{t("denied.title")}</h2>
      <p>{t("denied.text")}</p>
      <Link to={`/login?next=${encodeURIComponent(pathname + search)}`}>
        {t("denied.login")}
      </Link>
    </section>
  );
}
function Guard({
  children,
  staff = false,
}: {
  children: React.ReactNode;
  staff?: boolean;
}) {
  const u = useContext(UserContext);
  return !u || (staff && !["teacher", "admin"].includes(u.role)) ? (
    <Denied />
  ) : (
    <>{children}</>
  );
}
function LangSwitcher() {
  const { lang, setLang, t } = useLang();
  return (
    <div className="lang-switch" role="group" aria-label={t("lang.label")}>
      {LANGS.map((code: Lang) => (
        <button
          key={code}
          type="button"
          className="lang-button"
          aria-pressed={lang === code}
          lang={code}
          title={LANG_NAMES[code]}
          onClick={() => setLang(code)}
        >
          {LANG_LABELS[code]}
        </button>
      ))}
    </div>
  );
}
const roleName = (t: Translate, role: unknown) =>
  role === "student" || role === "teacher" || role === "admin"
    ? t(`role.${role}` as Key)
    : String(role ?? "");
function App() {
  const t = useT();
  const [user, setUser] = useState<Row | null>(null),
    [ready, setReady] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    api("/me")
      .then(setUser)
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);
  const teacher = user && ["teacher", "admin"].includes(user.role);
  const expire = useCallback(() => setUser(null), []);
  return (
    <UserContext.Provider value={user}>
      <BrowserRouter>
        <SessionWatcher onExpired={expire} />
        <div className="shell">
          <aside className="sidebar">
            <Link className="brand" to="/">
              <span className="brand-icon">м.</span>
              <span>
                Mini LMS<small>{t("brand.sub")}</small>
              </span>
            </Link>
            <p className="nav-label">{t("nav.label")}</p>
            <nav>
              <NavLink to="/courses">{t("nav.courses")}</NavLink>
              {user && (
                <>
                  <NavLink to="/my">{t("nav.my")}</NavLink>
                  <NavLink to="/grades">{t("nav.grades")}</NavLink>
                  <NavLink to="/profile">{t("nav.profile")}</NavLink>
                </>
              )}
              {teacher && (
                <>
                  <NavLink to="/teacher">{t("nav.materials")}</NavLink>
                  <NavLink to="/teacher/students">{t("nav.students")}</NavLink>
                  <NavLink to="/teacher/grades">{t("nav.teacherGrades")}</NavLink>
                </>
              )}
              {user?.role === "admin" && (
                <NavLink to="/admin">{t("nav.users")}</NavLink>
              )}
            </nav>
            <div className="sidebar-bottom">
              <LangSwitcher />
              <p>
                {user
                  ? `${user.display_name} · ${roleName(t, user.role)}`
                  : t("side.public")}
              </p>
              {user ? (
                <button
                  className="button secondary"
                  onClick={async () => {
                    try {
                      await api("/auth/logout", "POST");
                      setUser(null);
                    } catch (e) {
                      setError((e as Error).message);
                    }
                  }}
                >
                  {t("btn.logout")}
                </button>
              ) : (
                <Link className="button" to="/login">
                  {t("btn.login")}
                </Link>
              )}
            </div>
          </aside>
          <div className="workspace">
            <header className="topbar">
              <span>{t("top.tagline")}</span>
              <span className="pill">{t("top.db")}</span>
            </header>
            <main>
              {error && <p role="alert">{error}</p>}
              {!ready ? (
                <p>{t("app.checking")}</p>
              ) : (
                <Routes>
                  <Route path="/" element={user ? <Catalog /> : <Navigate to="/register" replace />} />
                  <Route path="/courses" element={<Catalog />} />
                  <Route path="/login" element={<Login onLogin={setUser} />} />
                  <Route path="/reset-password" element={<ResetPassword onReset={() => setUser(null)} />} />
                  <Route path="/admin/login" element={<Login admin onLogin={setUser} />} />
                  <Route
                    path="/register"
                    element={<Login register onLogin={setUser} />}
                  />
                  <Route
                    path="/my"
                    element={
                      <Guard>
                        <MyCourses />
                      </Guard>
                    }
                  />
                  <Route
                    path="/courses/:courseId"
                    element={
                      <Guard>
                        <CourseView />
                      </Guard>
                    }
                  />
                  <Route
                    path="/courses/:courseId/lessons/:lessonId"
                    element={
                      <Guard>
                        <LessonView />
                      </Guard>
                    }
                  />
                  <Route
                    path="/grades"
                    element={
                      <Guard>
                        <OwnGrades />
                      </Guard>
                    }
                  />
                  <Route
                    path="/profile"
                    element={
                      <Guard>
                        <Profile onChange={setUser} />
                      </Guard>
                    }
                  />
                  <Route
                    path="/teacher"
                    element={
                      <Guard staff>
                        <Materials />
                      </Guard>
                    }
                  />
                  <Route
                    path="/teacher/students"
                    element={
                      <Guard staff>
                        {user?.role === "admin" ? <AllStudents /> : <Students />}
                      </Guard>
                    }
                  />
                  <Route
                    path="/teacher/grades"
                    element={
                      <Guard staff>
                        <TeacherGrades />
                      </Guard>
                    }
                  />
                  <Route
                    path="/admin"
                    element={user?.role === "admin" ? <Admin /> : <Denied />}
                  />
                  <Route
                    path="*"
                    element={<Heading title={t("notFound")} />}
                  />
                </Routes>
              )}
            </main>
            <footer>
              {t("footer.name")}{" "}
              <span>{t("footer.note")}</span>
            </footer>
          </div>
        </div>
      </BrowserRouter>
    </UserContext.Provider>
  );
}
// Only an internal path: "/x", never "//host" or "/\\host" (open redirect).
function safeNext(value: string | null) {
  return value && /^\/(?![/\\])/.test(value) ? value : null;
}
function SessionWatcher({ onExpired }: { onExpired: () => void }) {
  const navigate = useNavigate();
  useEffect(() => {
    onSessionExpired = () => {
      const here = window.location.pathname + window.location.search;
      onExpired();
      if (!window.location.pathname.startsWith("/login"))
        navigate(`/login?expired=1&next=${encodeURIComponent(here)}`, {
          replace: true,
        });
    };
    return () => {
      onSessionExpired = null;
    };
  }, [navigate, onExpired]);
  return null;
}
// Same rules as check_password() on the server (decision D2).
function passwordRules(t: Translate, password: string, email = "") {
  return [
    { ok: password.length >= 8, text: t("pw.min8") },
    { ok: /\p{L}/u.test(password), text: t("pw.letter") },
    { ok: /\d/.test(password), text: t("pw.digit") },
    {
      ok:
        !password ||
        !email ||
        password.trim().toLowerCase() !== email.trim().toLowerCase(),
      text: t("pw.notEmail"),
    },
  ];
}
function PasswordFields({
  email = "",
  label,
}: {
  email?: string;
  label?: string;
}) {
  const t = useT();
  const [password, setPassword] = useState(""),
    [confirm, setConfirm] = useState("");
  const rules = passwordRules(t, password, email);
  return (
    <>
      <label>
        {label ?? t("pw.label")}
        <input
          name="password"
          type="password"
          autoComplete="new-password"
          maxLength={200}
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aria-describedby="password-rules"
        />
      </label>
      <ul className="password-rules" id="password-rules">
        {rules.map((r) => (
          <li key={r.text} className={password && r.ok ? "ok" : ""}>
            {r.text}
          </li>
        ))}
      </ul>
      <label>
        {t("pw.repeat")}
        <input
          name="confirm"
          type="password"
          autoComplete="new-password"
          maxLength={200}
          required
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />
      </label>
      {confirm && confirm !== password && (
        <p className="micro field-error">{t("pw.mismatch")}</p>
      )}
    </>
  );
}
// Client check before sending; the server checks the same rules again.
function passwordProblem(t: Translate, f: FormData, email = "") {
  const password = String(f.get("password") || "");
  if (password !== f.get("confirm")) return t("pw.mismatch");
  const failed = passwordRules(t, password, email).find((r) => !r.ok);
  return failed ? t("pw.problem", { rule: failed.text }) : "";
}
function Login({
  onLogin,
  register = false,
  admin = false,
}: {
  onLogin: (u: Row) => void;
  register?: boolean;
  admin?: boolean;
}) {
  const t = useT();
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [email, setEmail] = useState("");
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get("next"));
  return (
    <>
      <Heading
        title={register ? t("auth.register") : admin ? t("auth.adminLogin") : t("auth.login")}
        text={
          register ? t("auth.registerText") : t("auth.loginText")
        }
      />
      <form
        className="panel auth"
        onInput={() => setError("")}
        onSubmit={async (e) => {
          e.preventDefault();
          setError("");
          const form = new FormData(e.currentTarget);
          if (register) {
            const problem = passwordProblem(t, form, email);
            if (problem) return setError(problem);
            form.delete("confirm");
          }
          setBusy(true);
          const f = Object.fromEntries(form);
          try {
            const account = await api(
              register ? "/auth/register" : "/auth/login", "POST", f,
            );
            onLogin(account);
            navigate(
              next ||
                (account.role === "admin"
                  ? "/admin"
                  : account.role === "teacher"
                    ? "/teacher"
                    : "/my"),
            );
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        {params.get("expired") && !register && (
          <p className="notice" role="status">
            {t("auth.expired")}
          </p>
        )}
        {!admin ? (
          <label>
            {t("auth.role")}
            <select name="role" defaultValue="" required>
              <option value="" disabled>{t("auth.chooseRole")}</option>
              <option value="student">{t("auth.student")}</option>
              <option value="teacher">{t("auth.teacher")}</option>
            </select>
          </label>
        ) : <input type="hidden" name="role" value="admin" />}
        {register && (
          <label>
            {t("auth.name")}
            <input
              name="display_name"
              maxLength={100}
              autoComplete="name"
              required
            />
          </label>
        )}
        <label>
          Email
          <input
            name="email"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        {register ? (
          <PasswordFields email={email} />
        ) : (
          <label>
            {t("pw.label")}
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </label>
        )}
        <button className="button" disabled={busy}>
          {busy ? t("auth.sending") : register ? t("auth.create") : t("btn.login")}
        </button>
        {error && <p role="alert">{error}</p>}
        {!admin && !register && <Link to="/reset-password">{t("auth.forgot")}</Link>}
        <Link to={register ? "/login" : "/register"}>
          {register ? t("auth.haveAccount") : t("auth.create")} →
        </Link>
        {!register && !admin && <Link to="/admin/login">{t("auth.adminLink")}</Link>}
      </form>
    </>
  );
}
function ResetPassword({ onReset }: { onReset: () => void }) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  return (
    <>
      <Heading title={t("reset.title")} text={t("reset.text")} />
      <form className="panel auth" onInput={() => setError("")} onSubmit={async (event) => {
        event.preventDefault();
        setError("");
        const fields = new FormData(event.currentTarget);
        const password = fields.get("password");
        const problem = passwordProblem(t, fields);
        if (problem) return setError(problem);
        setBusy(true);
        try {
          await api("/auth/password-reset/confirm", "POST", {
            account_id: fields.get("account_id"),
            code: fields.get("code"),
            password,
          });
          onReset();
          setDone(true);
        } catch (err) {
          setError((err as Error).message);
        } finally {
          setBusy(false);
        }
      }}>
        {done ? (
          <p role="status">{t("reset.done")}</p>
        ) : (
          <>
            <label>
              {t("reset.accountId")}
              <input name="account_id" inputMode="numeric" pattern="[0-9]{12}" minLength={12} maxLength={12} required />
            </label>
            <label>
              {t("reset.code")}
              <input name="code" autoComplete="one-time-code" autoCapitalize="characters" spellCheck={false}
                pattern="[A-Za-z2-9]{4}" minLength={4} maxLength={4} required />
            </label>
            <PasswordFields label={t("pw.new")} />
            <button className="button" disabled={busy}>
              {busy ? t("reset.saving") : t("reset.save")}
            </button>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <Link to="/login">{t("reset.back")}</Link>
      </form>
    </>
  );
}

function Highlight({ text, q }: { text: string; q: string }) {
  const needle = q.trim();
  if (!needle) return <>{text}</>;
  const parts = text.split(new RegExp("(" + needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "i"));
  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === needle.toLowerCase() ? <mark key={i}>{part}</mark> : part,
      )}
    </>
  );
}

function SearchResults({ q }: { q: string }) {
  const t = useT();
  const term = q.trim();
  const [debounced, setDebounced] = useState("");
  const [result, setResult] = useState<Row | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(term), 250);
    return () => window.clearTimeout(id);
  }, [term]);
  useEffect(() => {
    let active = true;
    if (debounced.length < 2) {
      setResult(null);
      setError("");
      setBusy(false);
      return;
    }
    setBusy(true);
    api("/search?q=" + encodeURIComponent(debounced))
      .then((d) => {
        if (!active) return;
        setResult(d);
        setError("");
      })
      .catch((e) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, [debounced]);

  if (term.length < 2) return null;
  const groups: { key: "courses" | "lessons" | "people"; title: string }[] = [
    { key: "courses", title: t("search.courses") },
    { key: "lessons", title: t("search.lessons") },
    { key: "people", title: t("search.people") },
  ];
  const total = result ? groups.reduce((n, g) => n + (result[g.key]?.length ?? 0), 0) : 0;
  return (
    <section className="search-results panel" aria-label={t("search.results")} aria-busy={busy}>
      {error && <p role="alert">{error}</p>}
      {!error && !result && <p role="status">{t("search.loading")}</p>}
      {!error && result && total === 0 && !busy && <p role="status">{t("search.empty")}</p>}
      {!error &&
        result &&
        groups.map(({ key, title }) =>
          result[key]?.length ? (
            <div className="search-group" key={key}>
              <h3>
                {title} <span className="pill">{result[key].length}</span>
              </h3>
              <ul>
                {result[key].map((item: Row) => (
                  <li key={key + item.id}>
                    {key === "courses" && (
                      <Link to={`/courses/${item.id}`}>
                        <strong><Highlight text={item.title} q={debounced} /></strong>
                        {item.description && <span><Highlight text={item.description} q={debounced} /></span>}
                      </Link>
                    )}
                    {key === "lessons" && (
                      <Link to={`/courses/${item.course_id}/lessons/${item.id}`}>
                        <strong><Highlight text={item.title} q={debounced} /></strong>
                        <span>{t("search.inCourse", { course: item.course_title })}</span>
                      </Link>
                    )}
                    {key === "people" && (
                      <div className="search-person">
                        <strong><Highlight text={item.display_name} q={debounced} /></strong>
                        <span><Highlight text={item.email} q={debounced} /> · {t(`role.${item.role}` as "role.student")}</span>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ) : null,
        )}
    </section>
  );
}

function Catalog() {
  const t = useT();
  const { data, error } = useLoad("/courses");
  const [q, setQ] = useState("");

  const courses = Array.isArray(data)
    ? data
    : Array.isArray(data?.courses)
      ? data.courses
      : Array.isArray(data?.items)
        ? data.items
        : [];

  const filtered = courses.filter((c: Row) =>
    String(c.title ?? "").toLowerCase().includes(q.toLowerCase()),
  );

  return (
    <>
      <Heading
        title={t("catalog.title")}
        text={t("catalog.text")}
      />

      <label className="search">
        {t("catalog.search")}
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          type="search"
          maxLength={100}
        />
      </label>
      {q.trim().length < 2 && q.trim().length > 0 && <p className="micro">{t("search.hint")}</p>}
      <SearchResults q={q} />

      <State data={data} error={error} />

      <div className="course-grid">
        {filtered.map((c: Row, i: number) => (
          <Link className="course-card" key={c.id} to={`/courses/${c.id}`}>
            <div
              className={"course-art " + ["mint", "peach", "lavender"][i % 3]}
            >
              <b>{String(i + 1).padStart(2, "0")} / ↗</b>
            </div>

            <div className="course-body">
              <span className="eyebrow">
                {t("catalog.lessons", { n: c.lessons })} · {c.teacher}
              </span>
              <h3>{c.title}</h3>
              <p>{c.description}</p>
            </div>
          </Link>
        ))}
      </div>

      {filtered.length === 0 && data !== null && !error && (
        <p>{t("catalog.empty")}</p>
      )}
    </>
  );
}
function MyCourses() {
  const t = useT();
  const { data, error } = useLoad("/me/courses");
  return (
    <>
      <Heading
        title={t("my.title")}
        text={t("my.text")}
      />
      <State data={data} error={error} />
      {data?.length === 0 && <p>{t("my.empty")}</p>}
      {data?.map((c: Row) => (
        <section className="panel spaced" key={c.id}>
          <h2>
            <Link to={`/courses/${c.id}`}>{c.title} →</Link>
          </h2>
          <Progress p={c.progress} />
          <p>
            {t("my.lastActivity")} <DateText value={c.progress.last_activity} />
          </p>
        </section>
      ))}
    </>
  );
}
function Enroll({ courseId, onDone }: { courseId: string; onDone: () => void }) {
  const t = useT();
  const [error, setError] = useState("");
  return (
    <section className="panel">
      <button
        className="button"
        onClick={() =>
          api(`/courses/${courseId}/enroll`, "POST")
            .then(onDone)
            .catch((e) => setError(e.message))
        }
      >
        {t("course.enroll")}
      </button>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
function CourseView() {
  const { courseId = "" } = useParams();
  const { data: c, error, reload } = useLoad("/courses/" + courseId);
  const user = useContext(UserContext);
  const { t, status } = useLang();
  return (
    <>
      <State data={c} error={error} />
      {error && user?.role === "student" && (
        <Enroll courseId={courseId} onDone={reload} />
      )}
      {error && user && user.role !== "student" && (
        <p className="micro">
          {t("course.studentsOnly")}
        </p>
      )}
      {c && (
        <>
          <Heading title={c.title} text={c.description} />
          <section className="panel">
            <Progress p={c.progress} />
            {c.modules.map((m: Row) => (
              <section key={m.id}>
                <h2>
                  {m.position}. {m.title}
                </h2>
                {c.items
                  .filter((l: Row) => l.module_id === m.id)
                  .map((l: Row) => (
                    <div className="lesson-row" key={l.id}>
                      <span>{l.position}</span>
                      <div>
                        <Link to={`/courses/${c.id}/lessons/${l.id}`}>
                          <strong>{l.title}</strong>
                        </Link>
                        <p className="micro">{l.summary}</p>
                        <span>
                          {t("course.min", { n: l.duration_minutes })} ·{" "}
                          {l.video ? t("course.video") : t("course.text")} · {status(l.status)}
                        </span>
                        {l.demo && (
                          <span className="pill">{t("demoProgress")}</span>
                        )}
                      </div>
                    </div>
                  ))}
              </section>
            ))}
          </section>
          <CourseQuiz key={c.id} courseId={c.id} />
        </>
      )}
    </>
  );
}
// Shared watch accounting for both players (VIDEO_TECHNICAL_DESCRIPTION, V7/Y7): only
// continuous playback at normal speed becomes a span; pauses, seeks, hidden tab and
// rate changes cut the span. The server merges spans and completes the lesson at 90%.
function useWatchTracker(lessonId: number, onProgress: (p: Row) => void) {
  const last = useRef<{ time: number; wall: number } | null>(null),
    pending = useRef<[number, number] | null>(null),
    chain = useRef(Promise.resolve());
  const [error, setError] = useState("");
  function flush() {
    const span = pending.current;
    pending.current = null;
    if (!span || span[1] - span[0] < 0.05) return;
    chain.current = chain.current.then(async () => {
      try {
        onProgress(
          await api(`/lessons/${lessonId}/watch`, "POST", {
            start: span[0],
            end: span[1],
          }),
        );
        setError("");
      } catch (e) {
        setError((e as Error).message);
      }
    });
  }
  function reset() {
    flush();
    last.current = null;
  }
  function restart() {
    last.current = null;
  }
  function sample(time: number, rate: number, playing: boolean) {
    const wall = performance.now() / 1000;
    if (!playing || document.hidden) {
      reset();
      return;
    }
    const prev = last.current;
    last.current = { time, wall };
    if (!prev) return;
    const delta = time - prev.time,
      elapsed = wall - prev.wall;
    if (delta <= 0 || delta > Math.min(2, elapsed * rate + 0.2)) {
      flush();
      return;
    }
    if (!pending.current) pending.current = [prev.time, time];
    else pending.current[1] = time;
    if (pending.current[1] - pending.current[0] >= 4) flush();
  }
  useEffect(() => {
    function hidden() {
      if (document.hidden) reset();
    }
    document.addEventListener("visibilitychange", hidden);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
      reset();
    };
  }, [lessonId]);
  return { sample, reset, restart, error, setError };
}
function TrackedVideo({
  lesson,
  onProgress,
}: {
  lesson: Row;
  onProgress: (p: Row) => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const t = useWatchTracker(lesson.id, onProgress);
  const tr = useT();
  function tick() {
    const v = video.current!;
    t.sample(v.currentTime, v.playbackRate, !v.paused && !v.seeking);
  }
  return (
    <>
      <video
        ref={video}
        src={lesson.video_url}
        controls
        preload="metadata"
        onTimeUpdate={tick}
        onSeeking={t.reset}
        onSeeked={t.restart}
        onPause={t.reset}
        onEnded={t.reset}
        onPlay={t.restart}
        onRateChange={t.reset}
        onError={() =>
          t.setError(tr("video.unavailable"))
        }
      />
      <p className="micro">
        {tr("video.rule")}
      </p>
      {t.error && <p role="alert">{t.error}</p>}
    </>
  );
}
let youtubeApi: Promise<any> | null = null;
function loadYouTube(): Promise<any> {
  const w = window as any;
  if (w.YT?.Player) return Promise.resolve(w.YT);
  youtubeApi ??= new Promise((resolve, reject) => {
    const previous = w.onYouTubeIframeAPIReady;
    w.onYouTubeIframeAPIReady = () => {
      previous?.();
      resolve(w.YT);
    };
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.onerror = () => {
      youtubeApi = null;
      reject(Error("YouTube unavailable"));
    };
    document.head.append(script);
  });
  return youtubeApi;
}
// Y6-Y9: official IFrame Player API on youtube-nocookie.com, sampled every 250 ms so that
// a 2x speed step (~0.5 s) never looks like a seek.
function YouTubeVideo({
  lesson,
  onProgress,
}: {
  lesson: Row;
  onProgress: (p: Row) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const t = useWatchTracker(lesson.id, onProgress);
  const tr = useT();
  const [unavailable, setUnavailable] = useState(false),
    [warning, setWarning] = useState("");
  useEffect(() => {
    let alive = true,
      timer = 0,
      player: any = null;
    setUnavailable(false);
    setWarning("");
    loadYouTube()
      .then((YT) => {
        if (!alive || !box.current) return;
        const mount = document.createElement("div");
        box.current.replaceChildren(mount);
        const playing = () =>
          player?.getPlayerState?.() === YT.PlayerState.PLAYING;
        player = new YT.Player(mount, {
          host: "https://www.youtube-nocookie.com",
          videoId: lesson.youtube_id,
          playerVars: { rel: 0, playsinline: 1, origin: location.origin },
          events: {
            onReady: () => {
              const real = player.getDuration();
              if (real && Math.abs(real - lesson.video_duration) > 3)
                setWarning(tr("video.ytChanged"));
            },
            onStateChange: () => (playing() ? t.restart() : t.reset()),
            onPlaybackRateChange: () => t.reset(),
            onError: () => {
              t.reset();
              setUnavailable(true);
            },
          },
        });
        timer = window.setInterval(() => {
          if (playing())
            t.sample(player.getCurrentTime(), player.getPlaybackRate(), true);
        }, 250);
      })
      .catch(() => {
        if (alive) setUnavailable(true);
      });
    return () => {
      alive = false;
      window.clearInterval(timer);
      t.reset();
      player?.destroy?.();
    };
  }, [lesson.id]);
  const link = `https://www.youtube.com/watch?v=${lesson.youtube_id}`;
  return (
    <>
      {unavailable ? (
        <p className="notice" role="alert">
          {tr("video.ytUnavailable")}{" "}
          <a href={link} target="_blank" rel="noopener noreferrer">
            {tr("video.ytOpen")}
          </a>
        </p>
      ) : (
        <div className="youtube-frame">
          <div ref={box} />
        </div>
      )}
      <p className="micro">
        {tr("video.ytRule")}
      </p>
      {warning && <p role="alert">{warning}</p>}
      {t.error && <p role="alert">{t.error}</p>}
    </>
  );
}
function LessonView() {
  const { lessonId } = useParams();
  const { t, status } = useLang();
  const { data: l, error, reload } = useLoad("/lessons/" + lessonId);
  // Lesson order of the course (modules, then lessons): used for prev/next.
  const course = useLoad(l ? `/courses/${l.course_id}` : null);
  const items: Row[] = course.data?.items ?? [];
  const index = l ? items.findIndex((x) => x.id === l.id) : -1;
  const prev = index > 0 ? items[index - 1] : null,
    next = index >= 0 ? items[index + 1] ?? null : null;
  const [message, setMessage] = useState(""),
    [p, setP] = useState<Row | null>(null),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    setP(null);
    setMessage("");
  }, [lessonId]);
  return (
    <>
      <State data={l} error={error} />
      {l && (
        <>
          <p className="lesson-crumbs">
            <Link to={`/courses/${l.course_id}`}>
              ← {course.data?.title ?? t("lesson.toCourse")}
            </Link>
            {index >= 0 && (
              <span className="pill">
                {t("lesson.of", { n: index + 1, total: items.length })}
              </span>
            )}
          </p>
          <Heading
            title={l.title}
            text={`${t("course.min", { n: l.duration_minutes })} · ${l.summary}`}
          />
          <article className="panel prose">
            <p>
              {status((p || l).status)}
              {(p || l).demo ? ` · ${t("demoProgress")}` : ""}
            </p>
            {l.video_url ? (
              <>
                {l.video_provider === "youtube" && l.youtube_id ? (
                  <YouTubeVideo key={l.id} lesson={l} onProgress={setP} />
                ) : (
                  <TrackedVideo key={l.id} lesson={l} onProgress={setP} />
                )}
                <p>{t("lesson.watched", { n: (p || l).video_percent ?? 0 })}</p>
              </>
            ) : (
              <p className="micro">{t("lesson.textOnly")}</p>
            )}
            <div className="lesson-content">{l.content}</div>
            <h2>{t("lesson.practice")}</h2>
            <p>
              {l.practice || t("lesson.practiceDefault")}
            </p>
            {!l.video_url && (
              <button
                className="button"
                disabled={busy || Boolean((p || l).completed && !(p || l).demo)}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await api(`/lessons/${l.id}/complete`, "POST");
                    setMessage(t("lesson.completed"));
                    reload();
                  } catch (e) {
                    setMessage((e as Error).message);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {t("lesson.complete")}
              </button>
            )}
            <p role="status">{message}</p>
          </article>
          {index >= 0 && (
            <nav className="lesson-nav" aria-label={t("lesson.navLabel")}>
              {prev ? (
                <Link
                  className="button secondary"
                  to={`/courses/${l.course_id}/lessons/${prev.id}`}
                >
                  <small>{t("lesson.prev")}</small>
                  {prev.title}
                </Link>
              ) : (
                <span />
              )}
              {next ? (
                <Link
                  className="button"
                  to={`/courses/${l.course_id}/lessons/${next.id}`}
                >
                  <small>{t("lesson.next")}</small>
                  {next.title}
                </Link>
              ) : (
                <Link className="button" to={`/courses/${l.course_id}`}>
                  <small>{t("lesson.last")}</small>
                  {t("lesson.toQuiz")}
                </Link>
              )}
            </nav>
          )}
        </>
      )}
    </>
  );
}
function GradesTable({ items }: { items: Row[] }) {
  const t = useT();
  return items.length ? (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>{t("grades.courseLesson")}</th>
            <th>{t("grades.type")}</th>
            <th>{t("grades.score")}</th>
            <th>{t("grades.comment")}</th>
            <th>{t("grades.author")}</th>
          </tr>
        </thead>
        <tbody>
          {items.map((g) => (
            <tr key={g.id}>
              <td>
                {g.course}
                <br />
                {g.lesson || t("grades.courseTotal")}
              </td>
              <td>
                {
                  (
                    {
                      course: t("grades.kindCourse"),
                      lesson: t("grades.kindLesson"),
                      practice: t("grades.kindPractice"),
                    } as Row
                  )[g.kind]
                }
              </td>
              <td>
                <strong>
                  {g.score === null ? t("grades.notSet") : `${g.score} / 100`}
                </strong>
                {g.demo && <small> · {t("grades.demo")}</small>}
              </td>
              <td>{g.comment || "—"}</td>
              <td>
                {g.author || "—"}
                <br />
                {g.updated_at ? <DateText value={g.updated_at} /> : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <p>{t("grades.none")}</p>
  );
}
// Best final-quiz result; "не сдавал" is not the same as 0%.
function QuizResult({ q }: { q: Row }) {
  const t = useT();
  if (!q?.attempts) return <span className="micro">{t("quizResult.none")}</span>;
  return (
    <span>
      <strong>{q.best_percent}%</strong> · {t("quizResult.attempts", { n: q.attempts })}
      <br />
      <small>
        {t("quizResult.last")} <DateText value={q.last_at} />
      </small>
    </span>
  );
}
function OwnGrades() {
  const t = useT();
  const { data, error } = useLoad("/me/gradebook");
  return (
    <>
      <Heading
        title={t("own.title")}
        text={t("own.text")}
      />
      <State data={data} error={error} />
      {data && (
        <>
          <section className="panel">
            <h2>{t("own.quizzes")}</h2>
            {data.quiz.length ? (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>{t("own.course")}</th>
                      <th>{t("own.best")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.quiz.map((q: Row) => (
                      <tr key={q.course_id}>
                        <td>
                          <Link to={`/courses/${q.course_id}`}>{q.course}</Link>
                        </td>
                        <td>
                          <QuizResult q={q} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p>{t("own.noCourses")}</p>
            )}
          </section>
          <section className="panel spaced">
            <h2>{t("own.teacherGrades")}</h2>
            <GradesTable items={data.items} />
          </section>
        </>
      )}
    </>
  );
}
function Profile({ onChange }: { onChange: (u: Row) => void }) {
  const user = useContext(UserContext)!;
  const t = useT();
  const [message, setMessage] = useState("");
  return (
    <>
      <Heading title={t("profile.title")} text={`ID ${user.account_id} · ${user.email} · ${roleName(t, user.role)}`} />
      <form
        className="panel editor"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          try {
            onChange(
              await api("/me", "PATCH", {
                display_name: f.get("display_name"),
                bio: f.get("bio"),
              }),
            );
            setMessage(t("profile.saved"));
          } catch (e) {
            setMessage((e as Error).message);
          }
        }}
      >
        <label>
          {t("auth.name")}
          <input
            name="display_name"
            defaultValue={user.display_name}
            maxLength={100}
            required
          />
        </label>
        <label>
          {t("profile.about")}
          <textarea name="bio" defaultValue={user.bio} maxLength={500} />
        </label>
        <button className="button">{t("profile.save")}</button>
        <p role="status">{message}</p>
      </form>
      <ChangePassword email={user.email} />
    </>
  );
}
function ChangePassword({ email }: { email: string }) {
  const t = useT();
  const [message, setMessage] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [formKey, setFormKey] = useState(0);
  return (
    <form
      key={formKey}
      className="panel editor spaced"
      onInput={() => setError("")}
      onSubmit={async (e) => {
        e.preventDefault();
        setMessage("");
        setError("");
        const f = new FormData(e.currentTarget);
        const problem = passwordProblem(t, f, email);
        if (problem) return setError(problem);
        setBusy(true);
        try {
          await api("/me/password", "POST", {
            current_password: f.get("current_password"),
            new_password: f.get("password"),
          });
          setFormKey((k) => k + 1); // clears the fields
          setMessage(t("profile.passwordChanged"));
        } catch (err) {
          setError((err as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <h2>{t("profile.changePassword")}</h2>
      <label>
        {t("profile.currentPassword")}
        <input
          name="current_password"
          type="password"
          autoComplete="current-password"
          maxLength={200}
          required
        />
      </label>
      <PasswordFields email={email} label={t("pw.new")} />
      <button className="button" disabled={busy}>
        {busy ? t("profile.changing") : t("profile.change")}
      </button>
      {error && <p role="alert">{error}</p>}
      <p role="status">{message}</p>
    </form>
  );
}
function AllStudents() {
  const t = useT();
  const [q, setQ] = useState("");
  const { data, error, reload } = useLoad("/admin/students?" + new URLSearchParams({ q }));
  return <>
    <Heading title={t("students.title")} text={t("students.allText")} />
    <div className="toolbar">
      <label>{t("students.searchNameEmail")}
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} />
      </label>
      <button className="button secondary" onClick={reload}>{t("students.refresh")}</button>
    </div>
    <State data={data} error={error} />
    {data && <section className="panel table-wrap">
      <table><thead><tr><th>ID</th><th>{t("auth.name")}</th><th>{t("students.login")}</th><th>{t("auth.role")}</th></tr></thead>
        <tbody>{data.map((u: Row) => <tr key={u.id}>
          <td>{u.id}</td><td>{u.display_name}</td><td>{u.email}</td><td>{t("auth.student")}</td>
        </tr>)}</tbody>
      </table>
      {!data.length && <p>{t("students.empty")}</p>}
    </section>}
  </>;
}
function Students() {
  const t = useT();
  const courses = useLoad("/staff/courses");
  const [cid, setCid] = useState(""),
    [q, setQ] = useState(""),
    [selection, setSelection] = useState<Row | null>(null);
  const { data, error } = useLoad(
    "/staff/students?" +
      new URLSearchParams({ ...(cid ? { course_id: cid } : {}), q }),
  );
  return (
    <>
      <Heading
        title={t("students.title")}
        text={t("students.text")}
      />
      <div className="toolbar">
        <label>
          {t("students.searchName")}
          <input value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <label>
          {t("students.course")}
          <select
            value={cid}
            onChange={(e) => {
              setCid(e.target.value);
              setSelection(null);
            }}
          >
            <option value="">{t("students.allMine")}</option>
            {courses.data?.map((c: Row) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </label>
      </div>
      <State data={data} error={error || courses.error} />
      {data && (
        <section className="panel table-wrap">
          <table>
            <thead>
              <tr>
                <th>{t("students.student")}</th>
                <th>{t("students.course")}</th>
                <th>{t("students.lessonsProgress")}</th>
                <th>{t("students.quiz")}</th>
                <th>{t("students.activity")}</th>
              </tr>
            </thead>
            <tbody>
              {data.map((r: Row) => (
                <tr key={r.user_id + "-" + r.course_id}>
                  <td>
                    <button
                      className="text-button"
                      onClick={() => setSelection(r)}
                    >
                      {r.name} →
                    </button>
                  </td>
                  <td>{r.course}</td>
                  <td>
                    {r.completed}/{r.total} · {r.percent}%{" "}
                    {r.demo && <small>{t("students.demoShort")}</small>}
                  </td>
                  <td>
                    <QuizResult q={r.quiz} />
                  </td>
                  <td>
                    <DateText value={r.last_activity} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!data.length && <p>{t("students.empty")}</p>}
        </section>
      )}
      {selection && (
        <StudentDetail
          key={selection.course_id + "-" + selection.user_id}
          row={selection}
        />
      )}
    </>
  );
}
function StudentDetail({ row }: { row: Row }) {
  const { t, status } = useLang();
  const { data, error } = useLoad(
    `/staff/courses/${row.course_id}/students/${row.user_id}`,
  );
  return (
    <section className="panel spaced">
      <h2>
        {row.name} · {row.course}
      </h2>
      <State data={data} error={error} />
      {data && (
        <>
          <Progress p={data} />
          <p>
            {t("students.quizLabel")} <QuizResult q={data.quiz} />
          </p>
          {data.lessons.map((l: Row) => (
            <div className="lesson-row" key={l.id}>
              <strong>{l.title}</strong>
              <span>
                {status(l.status)} ·{" "}
                {l.video ? t("students.videoPercent", { n: l.video_percent ?? 0 }) : t("course.text")}{" "}
                {l.demo ? t("students.demoData") : ""}
              </span>
            </div>
          ))}
          <h3>{t("students.grades")}</h3>
          <GradesTable items={data.grades} />
        </>
      )}
    </section>
  );
}
function TeacherGrades() {
  const t = useT();
  const courses = useLoad("/staff/courses");
  const [cid, setCid] = useState("");
  return (
    <>
      <Heading
        title={t("tgrades.title")}
        text={t("tgrades.text")}
      />
      <State data={courses.data} error={courses.error} />
      <label>
        {t("students.course")}
        <select value={cid} onChange={(e) => setCid(e.target.value)}>
          <option value="">{t("tgrades.chooseCourse")}</option>
          {courses.data?.map((c: Row) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
      </label>
      {cid && <GradeEditor key={cid} cid={cid} />}
    </>
  );
}
function GradeEditor({ cid }: { cid: string }) {
  const t = useT();
  const students = useLoad("/staff/students?course_id=" + cid),
    course = useLoad("/courses/" + cid);
  const [uid, setUid] = useState(""),
    [kind, setKind] = useState("course"),
    [lid, setLid] = useState(""),
    [message, setMessage] = useState(""),
    [version, setVersion] = useState(0);
  const detail = useLoad(uid ? `/staff/courses/${cid}/students/${uid}` : null);
  const [score, setScore] = useState(""),
    [comment, setComment] = useState("");
  useEffect(() => {
    const existing = detail.data?.grades.find(
      (g: Row) =>
        g.kind === kind &&
        (kind === "course"
          ? g.lesson_id === null
          : String(g.lesson_id) === lid),
    );
    setScore(existing ? String(existing.score) : "");
    setComment(existing?.comment || "");
  }, [uid, kind, lid, detail.data]);

  return (
    <section className="panel spaced">
      <State data={students.data} error={students.error || course.error} />
      <form
        className="editor"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          try {
            await api(`/staff/courses/${cid}/grades`, "PUT", {
              user_id: Number(uid),
              lesson_id: kind === "course" ? null : Number(lid),
              kind,
              score: Number(f.get("score")),
              comment: f.get("comment"),
            });
            setMessage(t("tgrades.saved"));
            setVersion((v) => v + 1);
            detail.reload();
          } catch (e) {
            setMessage((e as Error).message);
          }
        }}
      >
        <label>
          {t("students.student")}
          <select value={uid} required onChange={(e) => setUid(e.target.value)}>
            <option value="">{t("tgrades.chooseStudent")}</option>
            {students.data?.map((s: Row) => (
              <option key={s.user_id} value={s.user_id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("grades.type")}
          <select value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="course">{t("grades.courseTotal")}</option>
            <option value="lesson">{t("grades.kindLesson")}</option>
            <option value="practice">{t("grades.kindPractice")}</option>
          </select>
        </label>
        {kind !== "course" && (
          <label>
            {t("tgrades.lesson")}
            <select
              value={lid}
              required
              onChange={(e) => setLid(e.target.value)}
            >
              <option value="">{t("tgrades.chooseLesson")}</option>
              {course.data?.items.map((l: Row) => (
                <option key={l.id} value={l.id}>
                  {l.title}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          {t("tgrades.score")}
          <input
            name="score"
            value={score}
            onChange={(e) => setScore(e.target.value)}
            type="number"
            min={0}
            max={100}
            step={1}
            required
          />
        </label>
        <label>
          {t("grades.comment")}
          <textarea
            name="comment"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            maxLength={2000}
          />
        </label>
        <button className="button" disabled={!uid}>
          {t("tgrades.save")}
        </button>
        <p role="status">{message}</p>
      </form>
      {uid && (
        <StudentDetail
          key={uid + "-" + version}
          row={{
            user_id: uid,
            course_id: cid,
            name: students.data?.find((s: Row) => String(s.user_id) === uid)
              ?.name,
            course: course.data?.title,
          }}
        />
      )}
    </section>
  );
}
function Materials() {
  const t = useT();
  const { data, error, reload } = useLoad("/staff/courses");
  const [chosen, setChosen] = useState("");
  return (
    <>
      <Heading
        title={t("mat.title")}
        text={t("mat.text")}
      />
      <State data={data} error={error} />
      <label>
        {t("students.course")}
        <select value={chosen} onChange={(e) => setChosen(e.target.value)}>
          <option value="">{t("mat.newCourse")}</option>
          {data?.map((c: Row) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
      </label>
      <CourseEditor
        key={chosen + JSON.stringify(data)}
        course={data?.find((c: Row) => String(c.id) === chosen)}
        onSave={reload}
      />
      {chosen && <ContentEditor key={chosen} cid={chosen} />}
    </>
  );
}
function CourseEditor({
  course: c,
  onSave,
}: {
  course?: Row;
  onSave: () => void;
}) {
  const t = useT();
  const [message, setMessage] = useState("");
  return (
    <form
      className="panel editor spaced"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        try {
          await api(
            "/staff/courses" + (c ? "/" + c.id : ""),
            c ? "PUT" : "POST",
            Object.fromEntries(f),
          );
          onSave();
          setMessage(t("profile.saved"));
        } catch (e) {
          setMessage((e as Error).message);
        }
      }}
    >
      <h2>{c ? t("mat.courseParams") : t("mat.createCourse")}</h2>
      <label>
        {t("mat.titleField")}
        <input name="title" required maxLength={200} defaultValue={c?.title} />
      </label>
      <label>
        {t("mat.slug")}
        <input
          name="slug"
          required
          pattern="[a-z0-9]+(-[a-z0-9]+)*"
          defaultValue={c?.slug}
        />
      </label>
      <label>
        {t("mat.description")}
        <textarea
          name="description"
          maxLength={5000}
          defaultValue={c?.description}
        />
      </label>
      <label>
        {t("mat.publication")}
        <select name="status" defaultValue={c?.status || "draft"}>
          <option value="draft">{t("mat.draft")}</option>
          <option value="published">{t("mat.published")}</option>
        </select>
      </label>
      <button className="button">{t("mat.saveCourse")}</button>
      {c && (
        <button
          className="button danger"
          type="button"
          onClick={async () => {
            if (!confirm(t("mat.confirmCourse"))) return;
            try {
              await api("/staff/courses/" + c.id, "DELETE");
              location.assign("/teacher");
            } catch (e) {
              setMessage((e as Error).message);
            }
          }}
        >
          {t("mat.deleteCourse")}
        </button>
      )}
      <p role="status">{message}</p>
    </form>
  );
}
function ContentEditor({ cid }: { cid: string }) {
  const t = useT();
  const { data, error, reload } = useLoad("/courses/" + cid);
  const [message, setMessage] = useState(""),
    [editing, setEditing] = useState<Row | null>(null);
  return (
    <section className="panel spaced">
      <h2>{t("mat.modulesLessons")}</h2>
      <State data={data} error={error} />
      {data?.modules.map((m: Row) => (
        <section className="module-editor" key={m.id}>
          <form
            className="toolbar"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              try {
                await api("/staff/modules/" + m.id, "PUT", {
                  title: f.get("title"),
                  position: Number(f.get("position")),
                });
                reload();
              } catch (e) {
                setMessage((e as Error).message);
              }
            }}
          >
            <label>
              {t("mat.moduleName")}
              <input name="title" required defaultValue={m.title} />
            </label>
            <label>
              {t("mat.position")}
              <input
                type="number"
                name="position"
                min={1}
                defaultValue={m.position}
                required
              />
            </label>
            <button className="button secondary">{t("mat.saveModule")}</button>
            <button
              type="button"
              className="button danger"
              onClick={async () => {
                if (!confirm(t("mat.confirmModule"))) return;
                try {
                  await api("/staff/modules/" + m.id, "DELETE");
                  reload();
                } catch (e) {
                  setMessage((e as Error).message);
                }
              }}
            >
              {t("mat.delete")}
            </button>
          </form>
          {data.items
            .filter((l: Row) => l.module_id === m.id)
            .map((l: Row) => (
              <div className="lesson-row" key={l.id}>
                <strong>
                  {l.position}. {l.title}
                </strong>
                <button
                  className="text-button"
                  onClick={async () => {
                    try {
                      setEditing({
                        ...(await api("/lessons/" + l.id)),
                        module_id: m.id,
                        position: l.position,
                      });
                    } catch (e) {
                      setMessage((e as Error).message);
                    }
                  }}
                >
                  {t("mat.edit")}
                </button>
                <button
                  className="text-button"
                  onClick={async () => {
                    if (!confirm(t("mat.confirmLesson")))
                      return;
                    try {
                      await api("/staff/lessons/" + l.id, "DELETE");
                      reload();
                    } catch (e) {
                      setMessage((e as Error).message);
                    }
                  }}
                >
                  {t("mat.delete")}
                </button>
              </div>
            ))}
          <button
            className="button secondary"
            onClick={() =>
              setEditing({
                module_id: m.id,
                position:
                  Math.max(
                    0,
                    ...data.items
                      .filter((l: Row) => l.module_id === m.id)
                      .map((l: Row) => l.position),
                  ) + 1,
              })
            }
          >
            {t("mat.addLesson")}
          </button>
        </section>
      ))}
      <form
        className="editor spaced"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget,
            f = new FormData(form);
          try {
            await api(`/staff/courses/${cid}/modules`, "POST", {
              title: f.get("title"),
              position: Number(f.get("position")),
            });
            form.reset();
            reload();
          } catch (e) {
            setMessage((e as Error).message);
          }
        }}
      >
        <h3>{t("mat.newModule")}</h3>
        <label>
          {t("mat.titleField")}
          <input name="title" required />
        </label>
        <label>
          {t("mat.order")}
          <input type="number" name="position" min={1} required />
        </label>
        <button className="button">{t("mat.addModule")}</button>
      </form>
      {editing && (
        <LessonEditor
          key={editing.id || "new" + editing.module_id}
          lesson={editing}
          onSave={() => {
            setEditing(null);
            reload();
          }}
        />
      )}
      <p role="status">{message}</p>
    </section>
  );
}
function LessonEditor({
  lesson: l,
  onSave,
}: {
  lesson: Row;
  onSave: () => void;
}) {
  const t = useT();
  const [message, setMessage] = useState("");
  return (
    <form
      className="editor panel spaced"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget),
          data = Object.fromEntries(f) as Row;
        for (const key of ["position", "duration_minutes"])
          data[key] = Number(data[key]);
        data.video_url = data.video_url || null;
        data.video_duration = data.video_duration
          ? Number(data.video_duration)
          : null;
        try {
          await api(
            l.id
              ? "/staff/lessons/" + l.id
              : `/staff/modules/${l.module_id}/lessons`,
            l.id ? "PUT" : "POST",
            data,
          );
          onSave();
        } catch (e) {
          setMessage((e as Error).message);
        }
      }}
    >
      <h3>{l.id ? t("mat.editing") : t("mat.newLesson")}</h3>
      {[
        ["title", t("mat.titleField")],
        ["summary", t("mat.summary")],
        ["position", t("mat.order")],
        ["duration_minutes", t("mat.duration")],
        ["video_url", t("mat.videoUrl")],
        ["video_duration", t("mat.videoDuration")],
      ].map(([key, label]) => (
        <label key={key}>
          {label}
          <input
            name={key}
            type={
              ["position", "duration_minutes", "video_duration"].includes(key)
                ? "number"
                : "text"
            }
            min={1}
            required={["title", "position", "duration_minutes"].includes(key)}
            defaultValue={l[key] ?? (key === "duration_minutes" ? 15 : "")}
          />
        </label>
      ))}
      <label>
        {t("mat.content")}
        <textarea name="content" rows={10} defaultValue={l.content} />
      </label>
      <label>
        {t("lesson.practice")}
        <textarea name="practice" rows={3} defaultValue={l.practice} />
      </label>
      <p className="micro">
        {t("mat.videoHint")}
      </p>
      <button className="button">{t("mat.saveLesson")}</button>
      <button className="button secondary" type="button" onClick={onSave}>
        {t("mat.close")}
      </button>
      <p role="status">{message}</p>
    </form>
  );
}
function AddUserForm({ onCreated, onError }: { onCreated: (email: string) => void; onError: (message: string) => void }) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="panel admin-add"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const f = new FormData(form);
        setBusy(true);
        onError("");
        try {
          const email = String(f.get("email") ?? "").trim();
          await api("/admin/users", "POST", {
            email,
            display_name: String(f.get("display_name") ?? "").trim(),
            role: String(f.get("role")),
            password: String(f.get("password") ?? ""),
          });
          form.reset();
          onCreated(email);
        } catch (err) {
          onError((err as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <h2>{t("admin.addTitle")}</h2>
      <div className="admin-add-grid">
        <label>{t("auth.name")}<input name="display_name" required maxLength={100} autoComplete="off" /></label>
        <label>Email<input name="email" type="email" required maxLength={254} autoComplete="off" /></label>
        <label>{t("admin.role")}
          <select name="role" defaultValue="student">
            <option value="student">{t("admin.roleStudent")}</option>
            <option value="teacher">{t("admin.roleTeacher")}</option>
            <option value="admin">{t("admin.roleAdmin")}</option>
          </select>
        </label>
        <label>{t("pw.label")}<input name="password" type="password" required maxLength={200} autoComplete="new-password" /></label>
      </div>
      <button className="account-button" disabled={busy}>{busy ? t("admin.creating") : t("admin.create")}</button>
    </form>
  );
}

function Admin() {
  const t = useT();
  const { locale } = useLang();
  const me = useContext(UserContext);
  const { data, error, reload } = useLoad("/admin/users");
  const [role, setRole] = useState<"student" | "teacher" | "admin">("student");
  const [query, setQuery] = useState("");
  const [saveError, setSaveError] = useState("");
  const [notice, setNotice] = useState("");
  const [editing, setEditing] = useState<{ id: number; name: string } | null>(null);
  const [issuing, setIssuing] = useState(false);
  const [issued, setIssued] = useState<{ accountId: string; code: string; expiresAt: string } | null>(null);
  const needle = query.trim().toLowerCase();
  const accounts = data?.filter((user: Row) =>
    needle
      ? `${user.display_name} ${user.email}`.toLowerCase().includes(needle)
      : user.role === role,
  );
  const fail = (err: unknown) => {
    setNotice("");
    setSaveError((err as Error).message);
  };

  return (
    <>
      <Heading title={t("admin.title")} />
      <AddUserForm
        onError={setSaveError}
        onCreated={(email) => {
          setNotice(t("admin.created", { email }));
          reload();
        }}
      />
      <div className="admin-tools">
        <div className="account-tabs" role="group" aria-label={t("admin.accountType")}>
          <button className="account-button" type="button" aria-pressed={!needle && role === "student"} onClick={() => { setQuery(""); setRole("student"); }}>{t("admin.students")}</button>
          <button className="account-button" type="button" aria-pressed={!needle && role === "teacher"} onClick={() => { setQuery(""); setRole("teacher"); }}>{t("admin.teachers")}</button>
          <button className="account-button" type="button" aria-pressed={!needle && role === "admin"} onClick={() => { setQuery(""); setRole("admin"); }}>{t("admin.roleAdmin")}</button>
        </div>
        <label className="search">
          {t("admin.search")}
          <input type="search" value={query} maxLength={100} onChange={(e) => setQuery(e.target.value)} />
        </label>
      </div>
      <State data={data} error={error} />
      {saveError && <p role="alert">{saveError}</p>}
      {notice && <p role="status">{notice}</p>}
      {issued && (
        <div className="notice account-reset-notice" role="status">
          <p>{t("admin.giveCode", { code: issued.code, id: issued.accountId })}</p>
          <p>{t("admin.validUntil", { time: new Date(issued.expiresAt).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }) })}</p>
          <button className="account-button" type="button" onClick={() => setIssued(null)}>{t("admin.hideCode")}</button>
        </div>
      )}
      {accounts?.length === 0 && <p>{needle ? t("admin.noMatches") : t("admin.empty")}</p>}
      {!!accounts?.length && (
        <div className="panel account-table">
          <table aria-label={needle ? t("admin.title") : role === "student" ? t("admin.students") : role === "teacher" ? t("admin.teachers") : t("admin.roleAdmin")}>
            <thead><tr><th>ID</th><th>{t("auth.name")}</th><th>Email</th><th>{t("admin.password")}</th><th>{t("admin.role")}</th><th>{t("admin.reset")}</th><th>{t("admin.actions")}</th></tr></thead>
            <tbody>
              {accounts.map((u: Row) => (
                <tr key={u.id}>
                  <td>{u.account_id}</td>
                  <td>
                    {editing && editing.id === u.id ? (
                      <form
                        className="admin-inline"
                        onSubmit={(e) => {
                          e.preventDefault();
                          setSaveError("");
                          api(`/admin/users/${u.id}`, "PATCH", { display_name: editing.name.trim() })
                            .then(() => { setEditing(null); reload(); })
                            .catch(fail);
                        }}
                      >
                        <input aria-label={t("admin.nameOf", { email: u.email })} value={editing.name} maxLength={100} required autoFocus onChange={(e) => setEditing({ id: u.id, name: e.target.value })} />
                        <button className="account-button" type="submit">{t("admin.save")}</button>
                        <button className="account-button" type="button" onClick={() => setEditing(null)}>{t("admin.cancel")}</button>
                      </form>
                    ) : (
                      u.display_name
                    )}
                  </td>
                  <td>{u.email}</td>
                  <td>{u.has_password ? t("admin.hasPassword") : t("admin.noPassword")}</td>
                  <td>
                    <select aria-label={t("admin.roleOf", { email: u.email })} value={u.role} onChange={(event) => {
                      setSaveError("");
                      setNotice("");
                      api(`/admin/users/${u.id}/role`, "PUT", { role: event.target.value })
                        .then(reload)
                        .catch(fail);
                    }}>
                      <option value="student">{t("admin.roleStudent")}</option>
                      <option value="teacher">{t("admin.roleTeacher")}</option>
                      <option value="admin">{t("admin.roleAdmin")}</option>
                    </select>
                  </td>
                  <td>
                    <button
                      className="account-button"
                      type="button"
                      aria-label={t("admin.issueFor", { name: u.display_name, email: u.email })}
                      disabled={issuing}
                      onClick={async () => {
                        setIssuing(true);
                        setIssued(null);
                        setSaveError("");
                        setNotice("");
                        try {
                          const result = await api(`/admin/users/${u.id}/password-reset-code`, "POST");
                          setIssued({ accountId: u.account_id, code: result.code, expiresAt: result.expires_at });
                        } catch (err) {
                          fail(err);
                        } finally {
                          setIssuing(false);
                        }
                      }}
                    >
                      {t("admin.issue")}
                    </button>
                  </td>
                  <td className="admin-actions">
                    <button className="account-button" type="button" aria-label={t("admin.editFor", { name: u.display_name, email: u.email })} onClick={() => setEditing({ id: u.id, name: u.display_name })}>{t("admin.edit")}</button>
                    <button
                      className="account-button danger"
                      type="button"
                      disabled={u.id === me?.id}
                      aria-label={t("admin.deleteFor", { name: u.display_name, email: u.email })}
                      onClick={() => {
                        if (!window.confirm(t("admin.confirmDelete", { name: u.display_name, email: u.email }))) return;
                        setSaveError("");
                        setNotice("");
                        api(`/admin/users/${u.id}`, "DELETE")
                          .then(() => { setNotice(t("admin.deleted", { email: u.email })); reload(); })
                          .catch(fail);
                      }}
                    >
                      {t("admin.delete")}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <LangProvider>
      <App />
    </LangProvider>
  </React.StrictMode>,
);


function CourseQuiz({ courseId }: { courseId: number }) {
  const { t, locale } = useLang();
  const { data: q, error, reload } = useLoad(`/courses/${courseId}/quiz`);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [opened, setOpened] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [result, setResult] = useState<Row | null>(null);
  return <section className="panel quiz-panel">
    <h2>{t("quiz.title")}</h2>
    <p>{t("quiz.text")}</p>
    {error && <p role="alert">{error}</p>}
    {!q && !error && <p>{t("quiz.loading")}</p>}
    {q && <>
      {!q.unlocked && <p role="status">{t("quiz.locked")}</p>}
      {q.unlocked && !q.ready && <p>{t("quiz.notReady")}</p>}
      <button disabled={!q.unlocked || !q.ready} onClick={() => setOpened(!opened)}>
        {opened ? t("quiz.hide") : q.staff ? t("quiz.view") : t("quiz.open")}
      </button>
      {opened && q.unlocked && q.ready && <>
        {q.staff ? <div className="quiz-table-wrap"><table className="quiz-table">
          <thead><tr><th>{t("quiz.topicQuestion")}</th><th>{t("quiz.options")}</th><th>{t("quiz.correct")}</th></tr></thead>
          <tbody>{q.questions.map((item: Row, i: number) => <tr key={item.id}>
            <td><strong>{i + 1}. {item.topic}</strong><p>{item.prompt}</p></td>
            <td>{item.options.map((text: string, index: number) => <p key={index}>{index + 1}. {text}</p>)}</td>
            <td><strong>{item.correct_index + 1}. {item.options[item.correct_index]}</strong></td>
          </tr>)}</tbody>
        </table></div> : <form onSubmit={async e => {
          e.preventDefault(); setBusy(true); setMessage("");
          try { setResult(await api(`/courses/${courseId}/quiz/attempts`, "POST", { answers })); reload(); }
          catch (e) { setMessage((e as Error).message); }
          finally { setBusy(false); }
        }}>
          {q.questions.map((item: Row, i: number) => <fieldset className="quiz-question" key={item.id}>
            <legend>{i + 1}. {item.prompt}</legend>
            {item.options.map((text: string, index: number) => <label className="quiz-option" key={index}>
              <input type="radio" name={`question-${item.id}`} required checked={answers[item.id] === index}
                onChange={() => { setAnswers({ ...answers, [item.id]: index }); setResult(null); }} />
              <span>{text}</span>
            </label>)}
          </fieldset>)}
          <button disabled={busy}>{busy ? t("quiz.checking") : t("quiz.submit")}</button>
        </form>}
      </>}
      {message && <p role="alert">{message}</p>}
      {result && <p role="status">{t("quiz.result", { correct: result.correct, total: result.total, percent: result.percent })}</p>}
      {!q.staff && q.attempts.length > 0 && <><h3>{t("quiz.attempts")}</h3><ul>{q.attempts.map((a: Row) =>
        <li key={a.id}>{new Date(a.created_at).toLocaleString(locale)}: {t("quiz.attempt", { correct: a.correct, total: a.total, percent: a.percent })}</li>)}</ul></>}
    </>}
  </section>;
}
