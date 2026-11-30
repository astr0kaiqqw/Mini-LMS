# Test Report: OWASP ZAP

Date: 2026-11-30 · Tool: ZAP 2.17.1

## Part 1. Baseline scan (passive)

Target: `http://127.0.0.1:5173`. Command: `make zap`.

| # | Test | Expected | Result |
|---|------|----------|--------|
| 1 | `make zap` while the app is stopped | Error message, the scan does not start | ✅ Pass |
| 2 | `make up`, open the app | Pages answer `200` | ✅ Pass |
| 3 | `make zap` while the app is running | Scan finishes, exit code `0` | ✅ Pass |
| 4 | Check the scan result | No `FAIL` findings | ✅ Pass: 0 FAIL, 7 WARN, 61 PASS |
| 5 | Check `zap-reports/` | HTML, MD and JSON reports are created | ✅ Pass |
| 6 | Push to GitHub | `OWASP ZAP` workflow passes | ⏳ Not run yet |

The 7 warnings are all missing security headers (CSP, anti-clickjacking,
X-Content-Type-Options, and others). None of them is high risk.

## Part 2. Attack test: does ZAP really detect an attack?

The baseline scan only reads responses. To check that ZAP catches a real
attack, we ran the ZAP **active** scan, which sends attack payloads.

This test was done **locally only**. The test code was not committed.

### Setup

- A test endpoint with a deliberate SQL injection was added locally:
  `GET /api/canary/sqli?q=...`. It only turns on when `ZAP_CANARY=1` is set.
- ZAP read all 50 backend endpoints from `/openapi.json` and attacked each one
  (`zap-api-scan.py`).

### What is malicious here

**SQL injection.** The endpoint builds its SQL query by gluing user input
straight into the text:

```python
sql = f"SELECT id, email FROM users WHERE email = '{q}'"
```

An attacker can send a quote `'` to break out of the string and add their own
SQL, for example `' OR '1'='1` to read every user. This lets an attacker read,
change or delete database data.

The safe way is a bound parameter: `text("... WHERE email = :q"), {"q": q}`.

### Test

| # | Test | Expected | Result |
|---|------|----------|--------|
| 7 | Active scan on the vulnerable endpoint | ZAP reports SQL Injection | ✅ Detected: **SQL Injection [40018], High** |
| 8 | Same scan on the real app endpoints | No SQL Injection reported | ✅ None found |

### Why it was detected

1. ZAP sent the payload `q='` (one quote).
2. The quote broke the SQL query, and the server answered
   **500 Internal Server Error** with the database error text:

   ```
   (psycopg.errors.SyntaxError) unterminated quoted string at or near "'''"
   LINE 1: SELECT id, email FROM users WHERE email = '''
   ```

3. ZAP saw that a single quote changed a normal `200` answer into a database
   syntax error. That means the input reaches the SQL query unescaped,
   so ZAP reported **SQL Injection**.

ZAP also reported **Source Code Disclosure - SQL [10099]**, because the
endpoint shows its own SQL query in the response.

The real app endpoints were not flagged, because they use SQLAlchemy with
bound parameters.

### ZAP log (short)

```
Number of Imported URLs: 50
WARN-NEW: Source Code Disclosure - SQL [10099] x 1
	http://127.0.0.1:8000/api/canary/sqli?q=demo@example.com (200 OK)
WARN-NEW: SQL Injection [40018] x 1
	http://127.0.0.1:8000/api/canary/sqli?q=%27 (500 Internal Server Error)
FAIL-NEW: 0  FAIL-INPROG: 0  WARN-NEW: 5  WARN-INPROG: 0  INFO: 0  IGNORE: 0  PASS: 116
```

### Conclusion

ZAP works as planned: it found the injected SQL vulnerability, showed the exact
payload and parameter, and did not raise false SQL injection alarms on the
real endpoints.
