# Changelog

## v5.4.0

- Added a separate, clearly conditional ERP overall planner when the reported lecture totals reconcile and a unique adjusted present count matches the displayed ERP percentage.
- Kept the lecture-only planner and official ERP percentage unchanged.
- Updated the fictional demo to simulate fixed attendance credits and both planners.

## v5.3.0

- Fixed raw ERP HTML in date-wise attendance status; display readable Present/Absent safely as text.
- Sorted date-wise history newest first, preserving multiple entries per date.
- Added an overall 75% target planner based on aggregate lecture counts, clearly distinguished from the official ERP percentage.
- Updated the interactive demo and extension ZIP.

## v5.2.0

- Fixed exclusion of non-standard subject codes such as HCL Tech. by parsing the attendance table's column structure.
- Kept visible ERP counts authoritative and added reconciliation against its displayed total.
- Distinguished official ERP percentage from the lecture-count ratio.
- Preserved zero counts and fixed the unavailable-official-percentage fallback.
- Improved course history lookup via row action IDs and added a warning when history is unavailable.
- Reorganized and tested the calculator, including exact 75% boundaries.
- Fixed manifest icon paths and added an installation ZIP.
- Added an interactive, fictional-data web demo.
- Updated privacy and installation documentation.

## v5.1.0

Previous published version: standard subject-code parsing, ERP sync, history and attendance target calculator.
