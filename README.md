# Copy and Paste GREP Styles

Version 1.0.3

Copy selected GREP styles from one paragraph style to multiple paragraph styles in the current InDesign document.

[Download latest release](https://github.com/JeremyLHoward/Copy-Paste-GREP-Styles/releases/latest) · [Project page](https://jeremylhoward.github.io/copy-paste-grep-styles/)

## What it does

- Choose a source paragraph style and copy all or selected GREP rules to multiple destination styles.
- Search source styles, GREP expressions, character styles, and destination styles.
- Add rules while skipping duplicates with the same expression and character style, or replace all existing destination GREP rules after confirmation.
- Keep destination selections when filtering; copy only selected rules matching the current rule filter.
- Preserve rule order, show results, and undo the copying operation in one step.
- Identify the author and script version in the main dialog, alerts, and replacement confirmation.

## Installation

1. On the release page, expand **Assets** and download **copy-paste-grep-styles.zip**.
2. Unzip the download. In InDesign, open **Window → Utilities → Scripts**.
3. Right-click **User** and choose **Reveal in Finder** or **Reveal in Explorer**.
4. Put `Copy-Paste GREP Styles_v1.0.3.jsxbin` in the Scripts Panel folder.

## How to use it

1. Open an InDesign document containing a paragraph style with GREP rules and at least one other paragraph style.
2. Run Copy-Paste GREP Styles from the Scripts panel.
3. Choose the source paragraph style, then select the GREP rules to copy. Clear the rule search to see all rules.
4. Select one or more destination paragraph styles. Use the search fields and Select All Filtered controls as needed.
5. Choose Add rules (skip duplicates) or Replace all existing rules, then click Copy to Selected Styles. Confirm replacement if prompted.
6. Review the results. Use Edit > Undo if you need to reverse the operation.

## Requirements

InDesign (ExtendScript) · macOS and Windows.

Jeremy verified that the v1.0.3 byline is centered in InDesign. The release was encoded and its package verified; this was a visual confirmation of the dialog, not a full regression test of copying behavior.

## License

[MIT License](LICENSE) · Copyright (c) 2026 Jeremy Howard.
