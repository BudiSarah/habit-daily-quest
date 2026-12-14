# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: functional-e2e.spec.js >> Modul Gacha, Inventory, & Shop (UC-10 s.d. UC-12) >> TC-27 [UC-10] Status Limited Banner tersedia di API
- Location: functional-e2e.spec.js:313:3

# Error details

```
AggregateError: apiRequestContext.get: connect ECONNREFUSED ::1:5000
connect ECONNREFUSED 127.0.0.1:5000
Call log:
  - → GET http://localhost:5000/api/banner/limited-status
    - user-agent: Playwright/1.66.0 (x64; windows 10.0) node/22.21
    - accept: */*
    - accept-encoding: gzip,deflate,br

```