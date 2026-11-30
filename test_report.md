# Test Report: OWASP ZAP

Date: 2026-11-30 · Tool: ZAP 2.17.1 · Run locally with Docker

## 1. Baseline scan (passive)

**What was done:** we started the app with `make up` and scanned it with `make zap`.
ZAP crawled the site and checked every response. It sends no attacks.

**How it worked:** the scan finished with no failures.

```
FAIL-NEW: 0  WARN-NEW: 7  PASS: 61
```

The 7 warnings are missing security headers (CSP, anti-clickjacking,
X-Content-Type-Options, and others). None of them is high risk.

## 2. Attack test (active)

**What was done:** to check that ZAP really catches attacks, we locally added a
test endpoint with a deliberate **SQL injection**:

```python
sql = f"SELECT id, email FROM users WHERE email = '{q}'"
```

User input goes straight into the SQL query, so an attacker can change the query
and read or delete data. Then ZAP's active scan attacked all backend endpoints.
The test endpoint was only used locally and is not committed.

**How it worked:** ZAP detected it.

```
WARN-NEW: SQL Injection [40018] x 1   (High)
	http://127.0.0.1:8000/api/canary/sqli?q=%27 (500 Internal Server Error)
```

**Why it was detected:** ZAP sent a single quote `'`. It broke the query, and
the server answered with a database error instead of a normal response:

```
unterminated quoted string at or near "'''"
```

That shows the input reaches SQL without protection. The real app endpoints
were not flagged, because they use safe parameterized queries.

## Result

ZAP works as planned: the baseline scan reports weak headers, and the active
scan finds a real SQL injection.
