# SSC CGL Practice (React + TypeScript + Chart.js)

Practice and mock tests built from the SSC CGL papers 2017–2026 in this bundle.

## Run

    cd ssc-practice
    npm install        # once
    npm run dev        # http://127.0.0.1:5173
    npm run build      # static site in dist/ (about 44 MB with the question images)

## Rebuild the question bank (only if the papers change)

    python3 tools/site_extract.py      # reads the PDFs, writes build/raw_questions.json and public/img/
    python3 tools/site_build_data.py   # classifies topics, flags repeats, writes public/data/{maths,reasoning,english,gs,computer,meta}.json

## Marking and timers (SSC CGL scheme)

- Tier 1: 100 Q, 60 min, +2 / −0.5, 25 Q per section.
- Tier 2 Paper I: Section I Maths 30 + Reasoning 30 (60 min), Section II English 45 + GA 25 (60 min), Section III Computer 20 (15 min); +3 / −1. Sections run one after another.
- Topic practice: 25 Q / 25 min by default; count, minutes and marking are editable.

Attempts and an in-progress test are stored in the browser (localStorage).

## Features

- Topic practice with fixed sets, random tests, repeat filters (asked 2+ or 3+ times) and per-set progress.
- Tier 1 mock (single 60 minute timer, or an optional 15 minutes per section), Tier 2 Paper I mock with sectional timers, and 259 previous year papers filtered by year and tier.
- Result analysis: score with negative marking, charts, topic accuracy, time analysis, target-score check, and a question review with bookmark and report buttons.
- Mistake notebook with spaced revision (1, 3 and 7 days), saved questions, reported questions with local answer corrections.
- Progress page: streak, daily goal, 14-day chart, weak-topic heatmap and a "practise my weakest topics" test.
- Study plan from an exam date and daily hours.
- Everything is stored in the browser; Export/Import on "My attempts" backs up attempts, notebook, bookmarks, reports and settings.

## Answer-key checks

`site_extract.py` reads the correct option of every response-sheet question in up to four independent ways
(green answer text, the ✓/✗ marks, the only unmarked option, green pixels on the option row) and keeps a question only
when the readings agree with the key (`v` = number of agreeing checks). Questions with conflicting readings are dropped.
`site_build_data.py` also drops identical questions whose keys disagree across papers, questions with Hindi-only text,
duplicate options, and maths text whose powers or roots were lost in extraction (those are shown as an image of the
question when the PDF allows a clean crop). Practice uses only `v > 0` questions by default.

## Deploy to GitHub Pages

The app uses relative paths and hash routes (`#/practice`), so it works at `https://<user>.github.io/<repo>/` with any repo name and needs no 404 redirect.

**Option A – GitHub Actions (recommended).** `.github/workflows/deploy.yml` builds and publishes on every push to `main`.

    cd ssc-practice
    git init && git add . && git commit -m "SSC CGL practice site"
    git branch -M main
    git remote add origin https://github.com/<user>/<repo>.git
    git push -u origin main

Then in the repository: **Settings → Pages → Build and deployment → Source: GitHub Actions**. The site URL appears in the Actions run.

**Option B – one command from your machine.** `npm run deploy` builds and pushes `dist/` to a `gh-pages` branch
(set **Settings → Pages → Source: Deploy from a branch → gh-pages / root** once).

Notes: the repo holds about 65 MB of question data and images (largest file 2.6 MB), within GitHub limits.
Rebuild the data with the Python tools before committing if the papers change.
