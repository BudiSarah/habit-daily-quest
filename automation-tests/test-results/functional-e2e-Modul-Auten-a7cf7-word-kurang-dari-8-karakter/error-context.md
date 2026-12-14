# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: functional-e2e.spec.js >> Modul Autentikasi & Manajemen Sesi (UC-01 s.d. UC-04) >> TC-02 [UC-01] Registrasi gagal karena password kurang dari 8 karakter
- Location: functional-e2e.spec.js:44:3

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
    - content-length: 69

```

# Page snapshot

```yaml
- generic [ref=e4]:
  - generic [ref=e5]:
    - heading "Gambit" [level=1] [ref=e6]
    - paragraph [ref=e7]: Gamify Habit
  - generic [ref=e8]:
    - generic [ref=e9]:
      - generic [ref=e10]: Username
      - generic [ref=e11]:
        - textbox "e.g., GambitHero" [required] [ref=e12]: Hero_02_2516
        - generic [ref=e13]: ...
    - generic [ref=e14]:
      - generic [ref=e15]: Email
      - generic [ref=e16]:
        - textbox "e.g., gambit@example.com" [required] [ref=e17]: hero02@test.com
        - generic [ref=e18]: ✓
    - generic [ref=e19]:
      - generic [ref=e20]: Password
      - textbox "e.g., ********" [active] [required] [ref=e22]: "1234567"
      - paragraph [ref=e23]: Minimal 8 karakter
    - button "Continue" [disabled]
  - paragraph [ref=e25]:
    - button "Already have an account? Log In." [ref=e26]
```