# Test Report: OWASP ZAP integration

| | |
|---|---|
| Date | 2026-11-30 |
| Branch / base | `main` rebased onto `origin/main` @ `05b8708` |
| Environment | macOS, Docker Desktop, `docker compose` stack (Postgres 17, FastAPI backend, Vite 7 dev server) |
| Scanner | `ghcr.io/zaproxy/zaproxy:stable`, ZAP **2.17.1**, `zap-baseline.py` (passive) |
| Target | `http://127.0.0.1:5173` (frontend; it proxies `/api` and `/health` to the backend) |
| Scope | Integration under test: `.github/workflows/zap.yml`, `make zap`, `.gitignore` entries |

## 1. Test cases and expected results

| ID | Test | Steps | Expected result |
|----|------|-------|-----------------|
| ZAP-01 | Guard: scan refuses to run without the app | Stack stopped → `make zap` | Prints `frontend не запущен: сначала make up`, exits non-zero, no ZAP container starts |
| ZAP-02 | App comes up for scanning | `make up`, then `curl` `/`, `/health/live`, `/api/demo/courses` via `:5173` | All three return `200` |
| ZAP-03 | Why the scan uses `127.0.0.1` (Vite host check) | `curl` `:5173/` with `Host: host.docker.internal` and with default host | `403` for `host.docker.internal`, `200` for `127.0.0.1` (confirms the `--network container:<frontend>` design) |
| ZAP-04 | Baseline scan runs to completion | `make zap` | ZAP spiders the target, runs passive rules, prints summary line; exit code `0` (warnings ignored with `-I`) |
| ZAP-05 | No FAIL-level findings | Read summary line | `FAIL-NEW: 0`, `FAIL-INPROG: 0` |
| ZAP-06 | Reports are produced | `ls zap-reports/`, parse JSON | `zap-report.html`, `zap-report.md`, `zap-report.json` exist, are non-empty, JSON parses |
| ZAP-07 | Generated output is not committed | `git check-ignore -v zap-reports/x` | Matched by `.gitignore` rule `zap-reports/` |
| ZAP-08 | `CLAUDE.md` is not committed | `git check-ignore -v CLAUDE.md` | Matched by `.gitignore` rule `CLAUDE.md` |
| ZAP-09 | CI workflow is valid and least-privilege | Parse `.github/workflows/zap.yml` | Valid YAML; triggers `push`/`pull_request` on `main` + `workflow_dispatch`; `permissions: contents: read` only; steps cover start → wait → scan → summary → artifact → teardown |
| ZAP-10 | CI workflow runs on GitHub | Push / open PR | Job `ZAP baseline scan` green, `zap-report` artifact attached, report in job summary |

## 2. Results

| ID | Result | Actual |
|----|--------|--------|
| ZAP-01 | ✅ PASS | `frontend не запущен: сначала make up` / `make: *** [zap] Error 1` |
| ZAP-02 | ✅ PASS | `/ 200`, `/health/live 200`, `/api/demo/courses 200` |
| ZAP-03 | ✅ PASS | `Host=host.docker.internal 403`, `Host=127.0.0.1 200` |
| ZAP-04 | ✅ PASS | 7 URLs crawled, 68 passive rules evaluated, `exit=0` |
| ZAP-05 | ✅ PASS | `FAIL-NEW: 0  FAIL-INPROG: 0  WARN-NEW: 7  WARN-INPROG: 0  INFO: 0  IGNORE: 0  PASS: 61` |
| ZAP-06 | ✅ PASS | `zap-report.html` (72.9 KB), `zap-report.md` (20.5 KB), `zap-report.json` (24.1 KB, parses) |
| ZAP-07 | ✅ PASS | `.gitignore:16:zap-reports/  zap-reports/x` |
| ZAP-08 | ✅ PASS | `.gitignore:15:CLAUDE.md  CLAUDE.md` |
| ZAP-09 | ✅ PASS | `{"contents"=>"read"}`; triggers and 9 steps as expected |
| ZAP-10 | ⏳ NOT RUN | The workflow has not been pushed yet; it runs on the first push/PR to `main` |

**Summary: 9 / 9 executed tests passed, 1 pending (CI run).**

### Findings reported by ZAP

From `zap-report.json`. All findings are missing HTTP security headers on the
frontend responses; there are no High-risk alerts.

| Plugin | Risk (confidence) | Instances | Alert |
|--------|-------------------|-----------|-------|
| 10038 | Medium (High) | 3 | Content Security Policy (CSP) Header Not Set |
| 10020 | Medium (Medium) | 3 | Missing Anti-clickjacking Header |
| 90004 | Low (Medium) | 3 | Cross-Origin-Embedder-Policy Header Missing or Invalid |
| 90004 | Low (Medium) | 3 | Cross-Origin-Opener-Policy Header Missing or Invalid |
| 90004 | Low (Medium) | 4 | Cross-Origin-Resource-Policy Header Missing or Invalid |
| 10063 | Low (Medium) | 5 | Permissions Policy Header Not Set |
| 10021 | Low (Medium) | 5 | X-Content-Type-Options Header Missing |
| 10109 | Informational (Medium) | 3 | Modern Web Application |
| 10049 | Informational (Medium) | 5 | Storable but Non-Cacheable Content |

Notes:

- The scanned frontend is the **Vite dev server**; `/@vite/client`,
  `/src/main.tsx` and the caching finding come from dev mode, not a production build.
- The classic spider does not execute JavaScript, so only 7 URLs of the React
  SPA were reached; backend API endpoints are not covered by this baseline scan.
- Findings are reported as WARN and do not fail the build (`-I`). Turning
  selected rules into FAIL is a follow-up (`.zap/rules.tsv` + `-c`).

### ZAP log

Full console output of `make zap` (2026-11-30, ZAP 2.17.1):

<details>
<summary>Show log (105 lines)</summary>

```
docker run --rm --network container:$(docker compose ps -q frontend) \
		-v "<repo>/zap-reports:/zap/wrk:rw" \
		ghcr.io/zaproxy/zaproxy:stable \
		zap-baseline.py -t http://127.0.0.1:5173 -r zap-report.html -w zap-report.md -J zap-report.json -I
Using the Automation Framework
Total of 7 URLs
PASS: Vulnerable JS Library (Powered by Retire.js) [10003]
PASS: In Page Banner Information Leak [10009]
PASS: Cookie No HttpOnly Flag [10010]
PASS: Cookie Without Secure Flag [10011]
PASS: Re-examine Cache-control Directives [10015]
PASS: Cross-Domain JavaScript Source File Inclusion [10017]
PASS: Content-Type Header Missing [10019]
PASS: Information Disclosure - Debug Error Messages [10023]
PASS: Information Disclosure - Sensitive Information in URL [10024]
PASS: Information Disclosure - Sensitive Information in HTTP Referrer Header [10025]
PASS: HTTP Parameter Override [10026]
PASS: Information Disclosure - Suspicious Comments [10027]
PASS: Off-site Redirect [10028]
PASS: Cookie Poisoning [10029]
PASS: User Controllable Charset [10030]
PASS: User Controllable HTML Element Attribute (Potential XSS) [10031]
PASS: Viewstate [10032]
PASS: Directory Browsing [10033]
PASS: Heartbleed OpenSSL Vulnerability (Indicative) [10034]
PASS: Strict-Transport-Security Header [10035]
PASS: HTTP Server Response Header [10036]
PASS: Server Leaks Information via "X-Powered-By" HTTP Response Header Field(s) [10037]
PASS: X-Backend-Server Header Information Leak [10039]
PASS: Secure Pages Include Mixed Content [10040]
PASS: HTTP to HTTPS Insecure Transition in Form Post [10041]
PASS: HTTPS to HTTP Insecure Transition in Form Post [10042]
PASS: User Controllable JavaScript Event (XSS) [10043]
PASS: Big Redirect Detected (Potential Sensitive Information Leak) [10044]
PASS: Retrieved from Cache [10050]
PASS: X-ChromeLogger-Data (XCOLD) Header Information Leak [10052]
PASS: Cookie without SameSite Attribute [10054]
PASS: CSP [10055]
PASS: X-Debug-Token Information Leak [10056]
PASS: Username Hash Found [10057]
PASS: X-AspNet-Version Response Header [10061]
PASS: PII Disclosure [10062]
PASS: Timestamp Disclosure [10096]
PASS: Hash Disclosure [10097]
PASS: Cross-Domain Misconfiguration [10098]
PASS: Source Code Disclosure [10099]
PASS: Weak Authentication Method [10105]
PASS: Reverse Tabnabbing [10108]
PASS: Dangerous JS Functions [10110]
PASS: Authentication Request Identified [10111]
PASS: Session Management Response Identified [10112]
PASS: Verification Request Identified [10113]
PASS: Script Served From Malicious Domain (polyfill) [10115]
PASS: ZAP is Out of Date [10116]
PASS: Absence of Anti-CSRF Tokens [10202]
PASS: Private IP Disclosure [2]
PASS: Server Side Technology Version with Known Vulnerabilities [20020]
PASS: Session ID in URL Rewrite [3]
PASS: Script Passive Scan Rules [50001]
PASS: Stats Passive Scan Rule [50003]
PASS: Insecure JSF ViewState [90001]
PASS: Java Serialization Object [90002]
PASS: Sub Resource Integrity Attribute Missing [90003]
PASS: Charset Mismatch [90011]
PASS: Application Error Disclosure [90022]
PASS: WSDL File Detection [90030]
PASS: Loosely Scoped Cookie [90033]
WARN-NEW: Missing Anti-clickjacking Header [10020] x 3 
	http://127.0.0.1:5173 (200 OK)
	http://127.0.0.1:5173/robots.txt (200 OK)
	http://127.0.0.1:5173/sitemap.xml (200 OK)
WARN-NEW: X-Content-Type-Options Header Missing [10021] x 5 
	http://127.0.0.1:5173 (200 OK)
	http://127.0.0.1:5173/@vite/client (200 OK)
	http://127.0.0.1:5173/robots.txt (200 OK)
	http://127.0.0.1:5173/sitemap.xml (200 OK)
	http://127.0.0.1:5173/src/main.tsx (200 OK)
WARN-NEW: Content Security Policy (CSP) Header Not Set [10038] x 3 
	http://127.0.0.1:5173 (200 OK)
	http://127.0.0.1:5173/robots.txt (200 OK)
	http://127.0.0.1:5173/sitemap.xml (200 OK)
WARN-NEW: Storable but Non-Cacheable Content [10049] x 5 
	http://127.0.0.1:5173 (200 OK)
	http://127.0.0.1:5173/@vite/client (200 OK)
	http://127.0.0.1:5173/robots.txt (200 OK)
	http://127.0.0.1:5173/sitemap.xml (200 OK)
	http://127.0.0.1:5173/src/main.tsx (200 OK)
WARN-NEW: Permissions Policy Header Not Set [10063] x 5 
	http://127.0.0.1:5173 (200 OK)
	http://127.0.0.1:5173/@vite/client (200 OK)
	http://127.0.0.1:5173/robots.txt (200 OK)
	http://127.0.0.1:5173/sitemap.xml (200 OK)
	http://127.0.0.1:5173/src/main.tsx (200 OK)
WARN-NEW: Modern Web Application [10109] x 3 
	http://127.0.0.1:5173 (200 OK)
	http://127.0.0.1:5173/robots.txt (200 OK)
	http://127.0.0.1:5173/sitemap.xml (200 OK)
WARN-NEW: Cross-Origin-Embedder-Policy Header Missing or Invalid [90004] x 10 
	http://127.0.0.1:5173 (200 OK)
	http://127.0.0.1:5173/robots.txt (200 OK)
	http://127.0.0.1:5173/sitemap.xml (200 OK)
	http://127.0.0.1:5173 (200 OK)
	http://127.0.0.1:5173/robots.txt (200 OK)
FAIL-NEW: 0	FAIL-INPROG: 0	WARN-NEW: 7	WARN-INPROG: 0	INFO: 0	IGNORE: 0	PASS: 61
zap exit=0
```

</details>
