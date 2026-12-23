# ABES Attendance Tracker

A lightweight Chrome/Brave extension for ABES Engineering College students. It reads attendance from the student's own logged-in ERP session. This is an independent student project by **Rajnish Kumar**, B.Tech CSE (Data Science), ABES Engineering College.

## Version 5.4.0

- Supports regular course codes and non-standard codes (including HCL Tech.).
- Separately displays the official ERP overall percentage and the lecture-count percentage (present / total × 100).
- Shows subject-wise and aggregate present, absent, total, and attendance percentages, including zero counts.
- Calculates the minimum future classes to attend to reach 75%, or the maximum classes that can be missed while staying at or above 75%.
- Shows cleaned Present/Absent labels and sorts date-wise history newest first, retaining multiple entries and lecture counts on the same date.
- Provides an overall 75% attendance planner using the summed present and total lecture counts. The ERP official percentage remains separate. An explicitly conditional ERP estimate is now available when verified table totals and a uniquely matching adjusted present count are available.
- Reports when parsed counts do not reconcile with the ERP total or when history is unavailable.
- Saves only the latest synced attendance locally. The user can clear it at any time.

## Install the extension

1. [Download the v5.4.0 installation ZIP](https://github.com/rajneeshchaurasia47-ctrl/ABES-Attendance-Tracker/raw/refs/heads/main/downloads/ABES-Attendance-Tracker-v5.4.0.zip).
2. Extract the ZIP to a permanent folder.
3. Open `chrome://extensions` (or `brave://extensions`).
4. Enable Developer mode and click **Load unpacked**.
5. Select the extracted folder that directly contains `manifest.json`. For upgrades, replace the files in your existing extension folder and click **Reload** on its Extensions card.
6. Pin the extension and log in to ABES ERP using the normal college portal.
7. Open My Attendance, select your semester, open the extension and click **Sync Now**.

A fresh sync is needed after updating to include courses previously omitted.

## Interactive demo

The repository also includes a standalone user interface demo (`index.html`, `demo.js`). It uses fictional records, does not contact ERP, and allows you to simulate attending or missing a class. Try the [live interactive demo](https://rajneeshchaurasia47-ctrl.github.io/ABES-Attendance-Tracker/). The real extension is installed separately.

## Development and verification

No third-party dependencies or backend service are required. The popup uses HTML, CSS, JavaScript and Chrome Manifest V3 APIs. The ERP parser identifies the attendance table by headers, falls back to known row structure where necessary, and preserves visible ERP counts.

```sh
node --test tests/*.test.js
```

The tests cover standard and non-standard codes, zero lecture counts, duplicate and malformed rows, unavailable history, reconciliation with ERP totals history status formatting and chronological order, aggregate planning, and the 75% calculator across 11,475 combinations of valid counts. Live results still depend on the authenticated ERP layout, so verify a fresh sync after installing the update.

## Privacy

- The extension does not collect or store ERP passwords or OTPs.
- It uses the already authenticated ERP tab when **Sync Now** is pressed. Requests are to the college ERP only.
- Attendance snapshots remain in Chrome local extension storage on the user's own browser.
- No data is sent to the developer or a third-party service.
- Use **Clear saved attendance** to remove the cached snapshot.
- Public demo records are fictional and separate from the real extension.

See [privacy policy](PRIVACY_POLICY.txt).

## Disclaimer

This project is not officially affiliated with ABES Engineering College. The ERP's official percentage may follow a different calculation method from the lecture-count ratio. The displayed value is unchanged. The ERP planner estimates a unique adjusted numerator using the displayed percentage and verified lecture total; it assumes the same denominator and fixed adjustment. It does not verify the college formula or guarantee eligibility. If the inference is unavailable, no ERP skip count is shown. Follow college rules and consult the official ERP regarding eligibility.
