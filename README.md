# Copy and Paste GREP Styles

Version 1.1.6

Copy selected GREP rules to multiple paragraph styles within one InDesign document or between open documents.

[Download latest release](https://github.com/JeremyLHoward/Copy-Paste-GREP-Styles/releases/latest) · [Project page](https://jeremylhoward.github.io/copy-paste-grep-styles/)

## Readable source

[View the script source](https://github.com/JeremyLHoward/Copy-Paste-GREP-Styles/blob/main/Copy-Paste%20GREP%20Styles_v1.1.6.jsx). This release includes the readable `.jsx` file. You can study, modify, and share it under the [MIT License](LICENSE).

## What it does

- Choose source and destination documents independently, then copy selected GREP rules to multiple paragraph styles.
- Search paragraph styles, GREP expressions, and character style names; use Select All Filtered to select matching items.
- Add rules while skipping duplicate expression and character style combinations, or replace all destination GREP rules after confirmation.
- Match character styles by their complete group paths and import missing styles with their base styles when copying between documents.
- Preserve rule order, report copied, skipped, replaced, and failed rules, and undo destination changes in one step.
- Resize the dialog and study or adapt the readable ExtendScript source under the MIT License.

## Installation

1. On the release page, expand **Assets** and download **copy-paste-grep-styles.zip**.
2. Unzip the download. In InDesign, open **Window → Utilities → Scripts**.
3. Right-click **User** and choose **Reveal in Finder** or **Reveal in Explorer**.
4. Put `Copy-Paste GREP Styles_v1.1.6.jsx` in the Scripts Panel folder.

## How to use it

1. Open the InDesign document containing the source GREP rules and, if needed, a separate destination document.
2. Run Copy-Paste GREP Styles from the Scripts panel.
3. Choose the source document and paragraph style, then select the GREP rules to copy.
4. Choose the destination document and one or more destination paragraph styles. Use the search fields and Select All Filtered controls as needed; filtering deselects hidden destination styles.
5. Choose Add rules (skip duplicates) or Replace all existing rules, then click Copy to Selected Styles. Confirm replacement if prompted.
6. Review the results. Use Edit > Undo in the destination document to reverse the operation.

## Requirements

InDesign (ExtendScript) · macOS and Windows.

Cross-document copying reuses existing destination character styles with the same full group path. Their destination formatting is retained. Missing character styles and their base styles are imported from a temporary copy of the source document.

## Validation

Source syntax and release packaging were checked. Version 1.1.6 has not been run in InDesign as part of this release update; native dialog appearance and copying behavior remain unverified here.

## License

[MIT License](LICENSE) · Copyright (c) 2026 Jeremy Howard.
