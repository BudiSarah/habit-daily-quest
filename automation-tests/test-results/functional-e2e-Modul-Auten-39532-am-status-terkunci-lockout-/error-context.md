# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: functional-e2e.spec.js >> Modul Autentikasi & Manajemen Sesi (UC-01 s.d. UC-04) >> TC-09 [UC-02] Login ditolak saat akun dalam status terkunci (lockout)
- Location: functional-e2e.spec.js:103:3

# Error details

```
AggregateError: apiRequestContext.post: connect ECONNREFUSED ::1:5000
connect ECONNREFUSED 127.0.0.1:5000
Call log:
  - → POST http://localhost:5000/api/auth/register
    - user-agent: Playwright/1.66.0 (x64; windows 10.0) node/22.21
    - accept: */*
    - accept-encoding: gzip,deflate,br
    - content-type: application/json
    - content-length: 80

```