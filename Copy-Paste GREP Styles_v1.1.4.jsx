#target 'indesign'

/* =======================================================================================================
    Copy and Paste GREP Styles
    Version: 1.1.4

    Author:   Jeremy Howard
    Website:  https://jeremylhoward.github.io/
    LinkedIn: https://www.linkedin.com/in/howarddesigns/


    -----------------------------------------------
    SCRIPT OVERVIEW
    -----------------------------------------------
    Choose source and destination documents, then copy selected GREP rules between paragraph styles

    -----------------------------------------------
    FUNCTION OUTLINE
    -----------------------------------------------
    collectStyles        - Read paragraph styles from the selected document
    showDialog           - Choose documents, filter styles and rules, and capture selections
    applyCopy            - Resolve destination character styles and run the copy inside one undo step
    copyGrepStyles       - Add or replace GREP rules and collect the results
    prepareTransfer      - Package missing character styles and their base styles in a temporary doc
    findCharacterStyle   - Match a character style by its complete group path
    stylePath            - Read the exact character style group path
    removeEmptyGroups    - Remove unused character style folders from the temp doc
    hasRule              - Detect matching expression / character style combinations
    reportResult         - Summarize copied, skipped, replaced, and failed rules
    displayName          - Include paragraph style groups in displayed names
    charStyleName        - Include character style groups in displayed names
    brandedMessage       - Add the author signature to alerts and replacement confirmations
    plural               - Format singular and plural labels

    -----------------------------------------------
    DIALOG FUNCTIONS (inside showDialog)
    -----------------------------------------------
    showSources / showRules / showTargets - Rebuild the lists using the users current searches and selections
    loadSourceDocument / loadTargetDocument - Load the selected document and reset its selection state
    selectSourceStyle    - Read the source selection and refresh the lists
    updateRuleSelection / updateTargetSelection - Remember visible selection changes
    selectAllRules       - Select visible rules or clear all rules, depending on its argument
    selectFilteredRules / clearRuleSelection - Handle the rule selection buttons
    selectFilteredTargets / clearTargetSelection - Handle the destination selection buttons
    selectedRules / selectedTargets - Return the rules and destination styles that will be copied
    updateStatus / positionStatus - Update the counts, Copy button, and right-aligned status text
    confirmCopy / cancelDialog - Accept or cancel the dialog
    initializeDialog / resizeDialog - Measure and position the dialog controls

======================================================================================================= */

(function () {

    //-- Adjust the initial dialog size, minimum size, and section spacing here
    var SCRIPT_TITLE            = 'Copy and Paste GREP Styles';
    var SCRIPT_VERSION          = '1.1.4';
    var BRANDING_BYLINE         = 'by Jeremy Howard';
    var BRANDING_WEBSITE        = 'jeremylhoward.github.io';
    var DIALOG_SIZE             = [980, 740];
    var DIALOG_MIN_SIZE         = [860, 620];
    var SCREEN_RESERVE          = [60, 110];
    var DIALOG_MARGIN           = 20;
    var BRANDING_TOP_MARGIN     = 5;
    var FOOTER_DIVIDER_HEIGHT   = 2;
    var SECTION_SPACING         = 12;
    var PANEL_MARGINS           = [14, 20, 14, 12];
    var CONTROL_SPACING         = 8;
    var SOURCE_HEIGHT_SHARE     = 0.46;
    var STATUS_HEIGHT           = 18;

    if (app.documents.length === 0) {
        alert(brandedMessage('You must have at least one document before running this script.'), SCRIPT_TITLE);
        return;
    }

    //-- Resolve the active document to a stable reference before document ordering can change
    var originalDoc = app.activeDocument.getElements()[0];

    //-- List the original active document first, followed by the other open documents
    var documents = [originalDoc];
    for (var d = 0; d < app.documents.length; d++) {
        var openDoc = app.documents[d].getElements()[0];
        if (openDoc.id !== originalDoc.id) { documents.push(openDoc); }
    }

    var choice = showDialog();
    if (!choice) { return; }

    //-- Resolve character styles before replacing any destination rules
    var transferFile = null;
    var result = null;
    try {
        if (choice.sourceDoc.id !== choice.targetDoc.id) {
            transferFile = prepareTransfer(choice);
        }
        app.doScript(applyCopy, ScriptLanguage.JAVASCRIPT, undefined, UndoModes.ENTIRE_SCRIPT, 'Copy GREP Styles');
    } catch (e) {
        alert(brandedMessage('Could not copy GREP styles.\r\r' + e.message), SCRIPT_TITLE);
        return;
    } finally {
        if (transferFile) {
            if (transferFile.exists) { transferFile.remove(); }
            transferFile.parent.remove();
        }
    }

    reportResult(result, choice);


    //====================================================================================================
    //-- Dialog
    //====================================================================================================

    //-- Gather all styles from a given document (excluding the built-in root style)
    function collectStyles(doc) {
        var noStyleId = doc.paragraphStyles[0].id;
        var allStyles = doc.allParagraphStyles;
        var entries = [];
        for (var i = 0; i < allStyles.length; i++) {
            if (allStyles[i].id === noStyleId) { continue; }
            entries.push({
                ref:       allStyles[i],
                id:        allStyles[i].id,
                name:      displayName(allStyles[i]),
                grepCount: allStyles[i].nestedGrepStyles.length
            });
        }
        return entries;
    }


    //-- Return document references, source styles, selected rules, target styles, and the replacement mode
    function showDialog() {
        var sourceDoc       = documents[0];
        var targetDoc       = documents[0];
        var sources         = [];
        var styles          = collectStyles(targetDoc);
        var current         = null;       //-- selected source entry
        var chosenRules     = [];         //-- captured on Copy, before the dialog closes
        var targetSel       = {};         //-- style id -> true for selected filtered destinations
        var ruleSel         = {};         //-- rule index -> true for selected filtered rules
        var busy            = false;
        var footerHeight    = 35;
        var headerHeight    = 20;
        var headerWidth     = 0;
        var statusReady     = false;


        //-- Ensure dialog doesn't start too big on small screens
        var initialSize = [DIALOG_SIZE[0], DIALOG_SIZE[1]];
        var minimumSize = [DIALOG_MIN_SIZE[0], DIALOG_MIN_SIZE[1]];
        var screen = null;

        try {
            var screens = $.screens;
            for (var si = 0; si < screens.length; si++) {
                if (!screen || screens[si].primary) { screen = screens[si]; }
                if (screens[si].primary) { break; }
            }
            if (screen) {
                var availableWidth = screen.right - screen.left - SCREEN_RESERVE[0];
                var availableHeight = screen.bottom - screen.top - SCREEN_RESERVE[1];
                if (availableWidth > 0 && availableHeight > 0) {
                    initialSize[0] = Math.min(initialSize[0], availableWidth);
                    initialSize[1] = Math.min(initialSize[1], availableHeight);
                    minimumSize[0] = Math.min(minimumSize[0], initialSize[0]);
                    minimumSize[1] = Math.min(minimumSize[1], initialSize[1]);
                }
            }
        } catch (_) {}


        //-- Create dialog
        var w = new Window('dialog', SCRIPT_TITLE, undefined, { resizeable: true });
            w.orientation   = 'column';
            w.alignChildren = ['fill', 'top'];
            w.margins       = [DIALOG_MARGIN, BRANDING_TOP_MARGIN, DIALOG_MARGIN, DIALOG_MARGIN];
            w.spacing       = SECTION_SPACING;
            w.preferredSize = initialSize;
            w.minimumSize   = minimumSize;

        //-- Author info
        var byline = w.add('statictext', undefined, BRANDING_BYLINE, { justify: 'center' });
            byline.alignment     = ['center', 'top'];
            byline.graphics.font = ScriptUI.newFont(byline.graphics.font.name, 'REGULAR', 11);

        var cols = w.add('group');
            cols.orientation   = 'row';
            cols.alignment     = ['fill', 'fill'];
            cols.alignChildren = ['fill', 'fill'];
            cols.spacing       = SECTION_SPACING;

        //-- Stack the source and rule panels in the left column
        var left = cols.add('group');
            left.orientation   = 'column';
            left.alignment     = ['fill', 'fill'];
            left.alignChildren = ['fill', 'fill'];
            left.spacing       = SECTION_SPACING;
            left.preferredSize = [470, 390];
            left.minimumSize   = [0, 0];

        var sourcePanel = left.add('panel', undefined, '1. Choose a source paragraph style');
            sourcePanel.orientation   = 'column';
            sourcePanel.alignment     = ['fill', 'fill'];
            sourcePanel.alignChildren = ['fill', 'top'];
            sourcePanel.margins       = PANEL_MARGINS;
            sourcePanel.spacing       = CONTROL_SPACING;

        var sourceDocument = sourcePanel.add('dropdownlist', undefined, []);
            sourceDocument.alignment = ['fill', 'top'];
            sourceDocument.helpTip   = 'Choose the document containing the source paragraph style.';

        var sourceFilterGroup = sourcePanel.add('group');
            sourceFilterGroup.orientation   = 'row';
            sourceFilterGroup.alignChildren = ['left', 'center'];
            sourceFilterGroup.spacing       = 6;

        var sourceLabel = sourceFilterGroup.add('statictext', undefined, 'Search:');
        var sourceSearch = sourceFilterGroup.add('edittext', undefined, '');
            sourceSearch.alignment = ['fill', 'center'];
            sourceSearch.preferredSize = [120, 24];
            sourceSearch.helpTip = 'Search style or group names. Filtering out the selected source clears it and its GREP rules.';

        var sourceHint = sourcePanel.add('statictext', undefined, 'Only styles containing GREP rules are listed.');

        var sourceList = sourcePanel.add('listbox', undefined, [], { multiselect: false });
            sourceList.alignment     = ['fill', 'fill'];
            sourceList.preferredSize = [430, 130];
            sourceList.minimumSize   = [0, 45];
            sourceList.helpTip       = 'Choose one paragraph style to see its GREP rules below.';

        var rulesPanel = left.add('panel', undefined, '2. Choose GREP rules to copy');
            rulesPanel.orientation   = 'column';
            rulesPanel.alignment     = ['fill', 'fill'];
            rulesPanel.alignChildren = ['fill', 'top'];
            rulesPanel.margins       = PANEL_MARGINS;
            rulesPanel.spacing       = CONTROL_SPACING;

        var ruleFilterGroup = rulesPanel.add('group');
            ruleFilterGroup.orientation   = 'row';
            ruleFilterGroup.alignChildren = ['left', 'center'];
            ruleFilterGroup.spacing       = 6;

        var rulesLabel = ruleFilterGroup.add('statictext', undefined, 'Search:');
        var rulesSearch = ruleFilterGroup.add('edittext', undefined, '');
            rulesSearch.alignment = ['fill', 'center'];
            rulesSearch.preferredSize = [120, 24];
            rulesSearch.helpTip = 'Search literal text in character style names or GREP expressions. Only selected matching rules are copied.';

        var ruleCount = rulesPanel.add('statictext', undefined, '');

        var rulesList = rulesPanel.add('listbox', undefined, [], {
            multiselect:     true,
            numberOfColumns: 2,
            showHeaders:     true,
            columnTitles:    ['Character Style', 'GREP Expression'],
            columnWidths:    [170, 260]
        });
            rulesList.alignment     = ['fill', 'fill'];
            rulesList.preferredSize = [430, 175];
            rulesList.minimumSize   = [0, 70];
            rulesList.helpTip       = 'Shift-click to select a range. Cmd-click (Mac) or Ctrl-click (Windows) to select individual rules.';

        var ruleBtns = rulesPanel.add('group');
            ruleBtns.alignment = ['left', 'bottom'];
            ruleBtns.spacing   = 10;

        var allRulesBtn = ruleBtns.add('button', undefined, 'Select All Filtered');
            allRulesBtn.helpTip = 'Select every rule matching the filter. Only selected matching rules will be copied.';
        var noRulesBtn  = ruleBtns.add('button', undefined, 'Deselect All');
            noRulesBtn.helpTip = 'Deselect all displayed rules.';

        //-- Give destinations their own full-height panel
        var right = cols.add('panel', undefined, '3. Choose destination paragraph styles');
            right.orientation   = 'column';
            right.alignment     = ['fill', 'fill'];
            right.alignChildren = ['fill', 'top'];
            right.margins       = PANEL_MARGINS;
            right.spacing       = CONTROL_SPACING;
            right.preferredSize = [430, 390];
            right.minimumSize   = [0, 0];

        var targetDocument = right.add('dropdownlist', undefined, []);
            targetDocument.alignment = ['fill', 'top'];
            targetDocument.helpTip   = 'Choose the document containing the destination paragraph styles.';

        for (var d = 0; d < documents.length; d++) {
            var documentLabel = documents[d].name + (d === 0 ? ' (active at launch)' : '');
            try { documentLabel += ' — ' + documents[d].fullName.parent.fsName; } catch (_) {}
            sourceDocument.add('item', documentLabel);
            targetDocument.add('item', documentLabel);
        }
        sourceDocument.selection = 0;
        targetDocument.selection = 0;

        var filterGroup = right.add('group');
            filterGroup.orientation   = 'row';
            filterGroup.alignment     = ['fill', 'top'];
            filterGroup.alignChildren = ['left', 'center'];
            filterGroup.spacing       = 6;

        var searchLabel = filterGroup.add('statictext', undefined, 'Search:');
        var search = filterGroup.add('edittext', undefined, '');
            search.alignment = ['fill', 'center'];
            search.preferredSize = [120, 24];
            search.helpTip = 'Type a style or group name to filter the list. Styles hidden by the filter are deselected.';

        var targetCount = right.add('statictext', undefined, '');

        var targetList = right.add('listbox', undefined, [], { multiselect: true });
            targetList.alignment     = ['fill', 'fill'];
            targetList.preferredSize = [390, 360];
            targetList.minimumSize   = [0, 100];
            targetList.helpTip       = 'Shift-click to select a range. Cmd-click (Mac) or Ctrl-click (Windows) to select individual styles.';

        var targetBtns = right.add('group');
            targetBtns.alignment = ['left', 'bottom'];
            targetBtns.spacing   = 10;

        var allShownBtn = targetBtns.add('button', undefined, 'Select All Filtered');
            allShownBtn.helpTip = 'Select every style matching the filter, including rows below the visible area.';

        var clearBtn = targetBtns.add('button', undefined, 'Deselect All');
            clearBtn.helpTip = 'Deselect all displayed destination styles.';

        //-- Keep existing-rule options separate from the selection panels
        var opts = w.add('panel', undefined, 'Existing GREP rules in destination styles');
            opts.orientation   = 'row';
            opts.alignment     = ['fill', 'top'];
            opts.alignChildren = ['left', 'center'];
            opts.margins       = [14, 18, 14, 10];
            opts.spacing       = 20;
            opts.preferredSize = [0, 64];
            opts.minimumSize   = [0, 64];
            opts.maximumSize   = [10000, 64];

        var addMode = opts.add('radiobutton', undefined, 'Add rules (skip duplicates)');
            addMode.value   = true;
            addMode.helpTip = 'Keep existing GREP rules. Skip rules with the same expression and character style.';

        var replaceMode = opts.add('radiobutton', undefined, 'Replace all existing rules');
            replaceMode.helpTip = 'Remove existing GREP rules from each selected destination before copying. You will be asked to confirm.';

        //-- Position a single text line against the panel's right margin
        var status = opts.add('statictext', undefined, '', { truncate: 'end' });
            status.alignment     = ['right', 'center'];
            status.preferredSize = [0, STATUS_HEIGHT];
            status.minimumSize   = [0, STATUS_HEIGHT];
            status.maximumSize   = [10000, STATUS_HEIGHT];

        var footer = w.add('group');
            footer.orientation   = 'column';
            footer.alignment     = ['fill', 'bottom'];
            footer.alignChildren = ['fill', 'top'];
            footer.spacing       = 6;

        //-- Share one footer row: website and version on the left, action buttons on the right
        var footerDivider = footer.add('panel');
            footerDivider.alignment   = ['fill', 'top'];
            footerDivider.minimumSize = [0, FOOTER_DIVIDER_HEIGHT];
            footerDivider.maximumSize = [10000, FOOTER_DIVIDER_HEIGHT];
            footerDivider.preferredSize = [0, FOOTER_DIVIDER_HEIGHT];

        var actionRow = footer.add('group');
            actionRow.orientation   = 'row';
            actionRow.alignment     = ['fill', 'top'];
            actionRow.alignChildren = ['left', 'center'];
            actionRow.spacing       = 12;

        var signature = actionRow.add('group');
            signature.orientation   = 'column';
            signature.alignment     = ['left', 'center'];
            signature.alignChildren = ['left', 'center'];
            signature.spacing       = 2;

        var websiteText = signature.add('statictext', undefined, BRANDING_WEBSITE);
            websiteText.graphics.font = ScriptUI.newFont(websiteText.graphics.font.name, 'REGULAR', 10);

        var versionText = signature.add('statictext', undefined, 'v' + SCRIPT_VERSION);
            versionText.graphics.font = ScriptUI.newFont(versionText.graphics.font.name, 'REGULAR', 10);

        var footerSpacer = actionRow.add('group');
            footerSpacer.alignment = ['fill', 'center'];
            footerSpacer.minimumSize = [0, 0];

        var btns = actionRow.add('group');
            btns.alignment = ['right', 'center'];
            btns.spacing   = 12;

        var cancelBtn = btns.add('button', undefined, 'Cancel', { name: 'cancel' });
        var copyBtn   = btns.add('button', undefined, 'Copy to Selected Styles', { name: 'ok' });

        //-- Rebuild the source list when searching, loading a document, or changing the source
        //   Clear the current source and its rules if the search hides it
        function showSources() {
            busy = true;
            sourceList.removeAll();
            var q = sourceSearch.text.toLowerCase();
            var selectedIndex = -1;
            for (var i = 0; i < sources.length; i++) {
                if (q && sources[i].name.toLowerCase().indexOf(q) === -1) { continue; }
                var item = sourceList.add('item', sources[i].name + '  (' + sources[i].grepCount + ')');
                item.entry = sources[i];
                if (current && current.id === sources[i].id) { selectedIndex = sourceList.items.length - 1; }
            }
            if (selectedIndex >= 0) { sourceList.selection = selectedIndex; }
            var sourceHidden = current && selectedIndex < 0;
            if (sourceHidden) {
                current = null;
                ruleSel = {};
            }
            sourceHint.text = !sources.length ? 'No paragraph styles in this document contain GREP rules.' :
                              (!sourceList.items.length ? 'No source styles match the search.' :
                              'Only styles containing GREP rules are listed.');
            sourceHint.helpTip = current ? 'Current source: ' + current.name : '';
            busy = false;
            if (sourceHidden) {
                showRules();
                showTargets();
            }
        }

        //-- Rebuild the rule list after source, search, or rule-selection changes
        //   Keep selections only for rules that remain in the filtered list
        function showRules() {
            busy = true;
            rulesList.removeAll();
            var q = rulesSearch.text.toLowerCase();
            var toSelect = [];
            var visibleSelections = {};
            if (current) {
                var rules = current.ref.nestedGrepStyles;
                for (var r = 0; r < rules.length; r++) {
                    var styleName = charStyleName(rules[r].appliedCharacterStyle);
                    var expression = String(rules[r].grepExpression);
                    if (q && styleName.toLowerCase().indexOf(q) === -1 &&
                        expression.toLowerCase().indexOf(q) === -1) { continue; }
                    var row = rulesList.add('item', styleName);
                    row.subItems[0].text = expression;
                    row.ruleIndex = r;
                    if (ruleSel[r]) {
                        toSelect.push(rulesList.items.length - 1);
                        visibleSelections[r] = true;
                    }
                }
            }
            ruleSel = visibleSelections;
            if (toSelect.length) { rulesList.selection = toSelect; }
            busy = false;
            updateStatus();
        }

        //-- Select all displayed rules when on is true; clear the selections when false
        function selectAllRules(on) {
            if (!on) { ruleSel = {}; }
            else {
                for (var r = 0; r < rulesList.items.length; r++) {
                    ruleSel[rulesList.items[r].ruleIndex] = true;
                }
            }
            showRules();
        }


        //-- Rebuild the destination list after document, source, search, or selection changes
        //   Keep selections only for destinations that remain in the filtered list
        function showTargets() {
            busy = true;
            targetList.removeAll();
            var q = search.text.toLowerCase();
            var toSelect = [];
            var visibleSelections = {};
            for (var t = 0; t < styles.length; t++) {
                var st = styles[t];
                if (current && sourceDoc.id === targetDoc.id && st.id === current.id) { continue; }
                if (q && st.name.toLowerCase().indexOf(q) === -1) { continue; }
                var label = st.name + (st.grepCount ? '  (' + st.grepCount + ' GREP)' : '');
                var item = targetList.add('item', label);
                item.entry = st;
                if (targetSel[st.id]) {
                    toSelect.push(targetList.items.length - 1);
                    visibleSelections[st.id] = true;
                }
            }
            targetSel = visibleSelections;
            if (toSelect.length) { targetList.selection = toSelect; }
            busy = false;
            updateStatus();
        }

        //-- Return selected GREP rules matching the rule search, in their original source order
        function selectedRules() {
            var out = [];
            if (!current) { return out; }
            var rules = current.ref.nestedGrepStyles;

            for (var r = 0; r < rulesList.items.length; r++) {
                var index = rulesList.items[r].ruleIndex;
                if (!ruleSel[index]) { continue; }
                var g = rules[index];
                out.push({ index: index, expression: g.grepExpression, charStyle: g.appliedCharacterStyle });
            }
            return out;
        }

        //-- Return selected destinations shown in the filtered list
        function selectedTargets() {
            var out = [];
            for (var t = 0; t < targetList.items.length; t++) {
                var entry = targetList.items[t].entry;
                if (targetSel[entry.id]) { out.push(entry); }
            }
            return out;
        }

        //-- Update selection counts, status text, and whether the Copy button is enabled
        function updateStatus() {
            var nRules = selectedRules().length;
            var targets = selectedTargets();
            ruleCount.text = nRules + ' of ' + rulesList.items.length + ' matching rules selected';
            ruleCount.helpTip = 'Only selected matching rules are copied. Clear the search to show all source rules.';
            targetCount.text = targets.length + ' selected / ' + targetList.items.length + ' matching filter';

            var text;
            if (!sources.length)          { text = 'Choose another source document. This document has no GREP rules.'; }
            else if (!current)            { text = 'Choose a paragraph style to copy from.'; }
            else if (!nRules)             { text = 'Choose at least one GREP style to copy.'; }
            else if (!targets.length)     { text = 'Select at least one destination paragraph style.'; }
            else {
                text = 'Copy ' + nRules + ' GREP style' + plural(nRules) + ' into ' +
                       targets.length + ' paragraph style' + plural(targets.length) + '.';
            }
            status.text = text.replace(/\n/g, ' ');
            status.helpTip = text;
            if (statusReady) { positionStatus(); }
            copyBtn.enabled = !!(current && nRules && targets.length);
        }

        //-- Read the source selection, select its rules, and refresh all three lists
        function selectSourceStyle() {
            if (busy) { return; }
            current = sourceList.selection ? sourceList.selection.entry : null;
            ruleSel = {};
            rulesSearch.text = '';
            if (current) {
                if (sourceDoc.id === targetDoc.id) { delete targetSel[current.id]; }
                for (var r = 0; r < current.ref.nestedGrepStyles.length; r++) { ruleSel[r] = true; }
            }
            showSources();
            showRules();
            showTargets();
        }

        //-- Load the source document, clear its searches, and select its first available source style
        //   Keep destination selections except for the source style when both documents match
        function loadSourceDocument() {
            sourceDoc = documents[sourceDocument.selection.index];
            sources = [];
            var entries = collectStyles(sourceDoc);
            for (var i = 0; i < entries.length; i++) {
                if (entries[i].grepCount > 0) { sources.push(entries[i]); }
            }
            current = null;
            ruleSel = {};
            sourceSearch.text = '';
            rulesSearch.text = '';
            showSources();
            busy = true;
            if (sourceList.items.length) { sourceList.selection = 0; }
            busy = false;
            selectSourceStyle();
        }

        //-- Load the destination document and clear its search and previous selections
        function loadTargetDocument() {
            targetDoc = documents[targetDocument.selection.index];
            styles = collectStyles(targetDoc);
            targetSel = {};
            search.text = '';
            showTargets();
        }

        //-- Record the selected rules in the filtered list
        function updateRuleSelection() {
            if (busy) { return; }
            ruleSel = {};
            for (var r = 0; r < rulesList.items.length; r++) {
                var row = rulesList.items[r];
                if (row.selected) { ruleSel[row.ruleIndex] = true; }
                else { delete ruleSel[row.ruleIndex]; }
            }
            updateStatus();
        }

        //-- Record the selected destinations in the filtered list
        function updateTargetSelection() {
            if (busy) { return; }
            targetSel = {};
            for (var v = 0; v < targetList.items.length; v++) {
                var item = targetList.items[v];
                if (item.selected) { targetSel[item.entry.id] = true; }
                else { delete targetSel[item.entry.id]; }
            }
            updateStatus();
        }

        //-- Select every destination matching the current search
        function selectFilteredTargets() {
            for (var v = 0; v < targetList.items.length; v++) { targetSel[targetList.items[v].entry.id] = true; }
            showTargets();
        }

        //-- Clear all destination selections
        function clearTargetSelection() {
            targetSel = {};
            showTargets();
        }

        //-- Select the rules currently displayed by the rule search
        function selectFilteredRules() {
            selectAllRules(true);
        }

        //-- Clear all rule selections
        function clearRuleSelection() {
            selectAllRules(false);
        }

        //-- Close without copying any rules
        function cancelDialog() {
            w.close(2);
        }

        //-- Confirm replacement if requested, capture the rules, and accept the dialog
        function confirmCopy() {
            if (replaceMode.value) {
                var n = selectedTargets().length;
                if (!confirm(brandedMessage('Replace GREP styles?\r\rAny existing GREP styles in the ' + n + ' selected paragraph style' + plural(n) +
                             ' will be removed and replaced with the copied rules.\r\rYou can undo this with Edit > Undo.'), false, SCRIPT_TITLE)) {
                    return;
                }
            }
            //-- Read the rule selection now, while the dialog still exists
            chosenRules = selectedRules();
            w.close(1);
        }

        //-- Anchor the text-sized control itself; native justification can be ignored on macOS
        function positionStatus() {
            var right = opts.size.width - 14;
            var available = Math.max(0, right - replaceMode.bounds.right - opts.spacing);
            var measured = status.graphics.measureString(status.text, status.graphics.font);
            var width = Math.min(available, Math.ceil(measured.width) + 2);
            var top = Math.round(replaceMode.bounds.top + (replaceMode.size.height - STATUS_HEIGHT) / 2);
            status.bounds = [right - width, top, right, top + STATUS_HEIGHT];
        }

        //-- Anchor the lower rows and give all remaining height to the selection panels
        function resizeDialog() {
            var margin = DIALOG_MARGIN;
            var gap = SECTION_SPACING;
            var width = w.size.width - margin * 2;
            var optionsHeight = 64;
            var footerTop = w.size.height - margin - footerHeight;
            var optionsTop = footerTop - gap - optionsHeight;
            var contentTop = BRANDING_TOP_MARGIN + headerHeight + gap;
            var contentHeight = optionsTop - gap - contentTop;
            var leftWidth = Math.floor((width - gap) * 0.51);
            var sourceHeight = Math.floor((contentHeight - gap) * SOURCE_HEIGHT_SHARE);

            //-- Center the text-sized control itself; native text justification can be ignored
            var bylineWidth = Math.min(headerWidth, width);
            var bylineLeft = Math.round((w.size.width - bylineWidth) / 2);
            byline.bounds = [bylineLeft, BRANDING_TOP_MARGIN, bylineLeft + bylineWidth, BRANDING_TOP_MARGIN + headerHeight];
            cols.bounds = [margin, contentTop, margin + width, contentTop + contentHeight];
            left.bounds = [0, 0, leftWidth, contentHeight];
            right.bounds = [leftWidth + gap, 0, width, contentHeight];
            sourcePanel.bounds = [0, 0, leftWidth, sourceHeight];
            rulesPanel.bounds = [0, sourceHeight + gap, leftWidth, contentHeight];
            opts.bounds = [margin, optionsTop, margin + width, optionsTop + optionsHeight];
            footer.bounds = [margin, footerTop, margin + width, footerTop + footerHeight];

            sourcePanel.layout.resize();
            rulesPanel.layout.resize();
            right.layout.resize();
            opts.layout.resize();
            positionStatus();
            footer.layout.resize();
        }

        //-- Measure the controls and apply the initial dialog size when it first appears
        function initializeDialog() {
            w.layout.layout(true);
            //-- Apply the screen-limited size after measuring the controls
            headerHeight = byline.size.height;
            headerWidth = byline.size.width;
            footerHeight = FOOTER_DIVIDER_HEIGHT + footer.spacing + actionRow.size.height;
            w.size = initialSize;
            statusReady = true;
            resizeDialog();
            w.center();
            sourceSearch.active = true;
        }

        //-- Assign function references without parentheses so ScriptUI calls them when events occur
        sourceDocument.onChange = loadSourceDocument;
        targetDocument.onChange = loadTargetDocument;
        sourceList.onChange     = selectSourceStyle;
        rulesList.onChange      = updateRuleSelection;
        targetList.onChange     = updateTargetSelection;

        sourceSearch.onChanging = showSources;
        rulesSearch.onChanging  = showRules;
        search.onChanging       = showTargets;

        allRulesBtn.onClick = selectFilteredRules;
        noRulesBtn.onClick  = clearRuleSelection;
        allShownBtn.onClick = selectFilteredTargets;
        clearBtn.onClick    = clearTargetSelection;
        cancelBtn.onClick   = cancelDialog;
        copyBtn.onClick     = confirmCopy;

        w.onResizing = resizeDialog;
        w.onResize   = resizeDialog;
        w.onShow     = initializeDialog;

        //-- Call this function now to populate the source list before opening the dialog
        loadSourceDocument();

        if (w.show() !== 1) { return null; }

        var targets = selectedTargets(), refs = [];
        for (var t = 0; t < targets.length; t++) { refs.push(targets[t]); }

        return { source: current, sourceDoc: sourceDoc, targetDoc: targetDoc,
                 rules: chosenRules, targets: refs, replace: replaceMode.value };
    }


    //====================================================================================================
    //-- Copy
    //====================================================================================================

    //-- Import missing character styles from the source doc, resolve each rule, and copy into the chosen destinations
    function applyCopy() {
        var rules = [];
        if (transferFile) {
            choice.targetDoc.importStyles(ImportFormat.CHARACTER_STYLES_FORMAT, transferFile,
                                          GlobalClashResolutionStrategy.DO_NOT_LOAD_THE_STYLE);
        }
        for (var r = 0; r < choice.rules.length; r++) {
            var sourceRule = choice.rules[r];
            var characterStyle = choice.sourceDoc.id === choice.targetDoc.id ? sourceRule.charStyle :
                                 findCharacterStyle(choice.targetDoc, sourceRule.charStyle, choice.sourceDoc);
            if (!characterStyle || !characterStyle.isValid) {
                throw new Error('Could not resolve destination character style: ' + charStyleName(sourceRule.charStyle));
            }
            rules.push({ expression: sourceRule.expression, charStyle: characterStyle });
        }
        result = copyGrepStyles(rules, choice.targets, choice.replace);
    }


    //-- Match path components separately so group names containing slashes remain distinct
    function stylePath(style) {
        var parts = [style.name];
        var parent = style.parent;
        while (parent && parent.constructor.name === 'CharacterStyleGroup') {
            parts.unshift(parent.name);
            parent = parent.parent;
        }
        return parts;
    }

    //-- Find the matching character style in the target doc by name and group path; return null if missing
    function findCharacterStyle(doc, sourceStyle, sourceDoc) {
        //-- Match [None] by its root ID rather than its localized name
        if (sourceStyle.id === sourceDoc.characterStyles[0].id) { return doc.characterStyles[0]; }
        var parts = stylePath(sourceStyle);
        var parent = doc;
        for (var i = 0; i < parts.length - 1; i++) {
            parent = parent.characterStyleGroups.itemByName(parts[i]);
            if (!parent.isValid) { return null; }
        }
        var found = parent.characterStyles.itemByName(parts[parts.length - 1]);
        return found.isValid ? found : null;
    }

    //-- Use native style import to preserve formatting, swatches, and based-on relationships
    //-- Package missing character styles in a temporary document copy
    function prepareTransfer(choice) {
        var needed = {};
        var missing = false;

        //-- Find character styles missing from the destination
        for (var r = 0; r < choice.rules.length; r++) {
            var style = choice.rules[r].charStyle;
            if (findCharacterStyle(choice.targetDoc, style, choice.sourceDoc)) { continue; }
            missing = true;

            //-- Include each missing style and its base styles
            while (style && style.isValid && style.constructor.name === 'CharacterStyle') {
                if (needed['s' + style.id]) { break; }
                needed['s' + style.id] = style;
                style = style.basedOn;
            }
        }

        //-- Skip packaging if all character styles already exist
        if (!missing) { return null; }

        //-- Create a uniquely named temporary folder
        var folder = new Folder(Folder.temp.fsName + '/CopyGrepStyles-' + new Date().getTime());
        var suffix = 0;
        while (folder.exists) {
            suffix++;
            folder = new Folder(Folder.temp.fsName + '/CopyGrepStyles-' + new Date().getTime() + '-' + suffix);
        }
        if (!folder.create()) { throw new Error('Could not create a temporary folder for character styles.'); }

        var file = new File(folder.fsName + '/Character Styles.indd');
        var snapshot = null;
        var interaction = app.scriptPreferences.userInteractionLevel;
        var ready = false;

        try {
            //-- Suppress prompts and open a hidden copy of the source
            app.scriptPreferences.userInteractionLevel = UserInteractionLevels.NEVER_INTERACT;
            choice.sourceDoc.saveACopy(file);
            snapshot = app.open(file, false);

            //-- Keep [None] and the required styles in the temp doc
            var keep = {};
            keep['s' + snapshot.characterStyles[0].id] = true;
            for (var key in needed) {
                if (!needed.hasOwnProperty(key)) { continue; }
                var retained = findCharacterStyle(snapshot, needed[key], choice.sourceDoc);
                if (!retained) { throw new Error('Could not package character style: ' + charStyleName(needed[key])); }
                keep['s' + retained.id] = true;
            }

            //-- Remove unneeded character styles from the temp doc
            var all = snapshot.allCharacterStyles;
            for (var c = all.length - 1; c >= 0; c--) {
                if (!keep['s' + all[c].id]) { all[c].remove(snapshot.characterStyles[0]); }
            }

            //-- Remove empty groups so unrelated folders are not imported
            removeEmptyGroups(snapshot);

            //-- Save the prepared copy and return its file
            snapshot.save();
            ready = true;
            return file;

        } finally {
            try {
                //-- Close the temp doc, even if packaging fails
                if (snapshot && snapshot.isValid) { snapshot.close(SaveOptions.NO); }
            } finally {
                //-- Restore the original prompt settings
                app.scriptPreferences.userInteractionLevel = interaction;

                //-- Delete temporary files if packaging failed
                if (!ready) {
                    if (file.exists) { file.remove(); }
                    folder.remove();
                }
            }
        }
    }

    //-- Remove empty style groups
    function removeEmptyGroups(parent) {
        for (var i = parent.characterStyleGroups.length - 1; i >= 0; i--) {
            var group = parent.characterStyleGroups[i];
            removeEmptyGroups(group);
            if (group.characterStyles.length === 0 && group.characterStyleGroups.length === 0) { group.remove(); }
        }
    }

    //-- Copy GREP rules into the selected paragraph styles and return the results
    function copyGrepStyles(rules, targets, replace) {
        var res = { added: 0, skipped: 0, removed: 0, touched: 0, failed: [] };

        for (var t = 0; t < targets.length; t++) {
            var target = targets[t].ref;
            var addedHere = 0;

            try {
                if (replace) {
                    var existing = target.nestedGrepStyles;
                    for (var x = existing.length - 1; x >= 0; x--) {
                        existing[x].remove();
                        res.removed++;
                    }
                }

                for (var r = 0; r < rules.length; r++) {
                    if (!replace && hasRule(target, rules[r])) {
                        res.skipped++;
                        continue;
                    }
                    target.nestedGrepStyles.add({
                        grepExpression:        rules[r].expression,
                        appliedCharacterStyle: rules[r].charStyle
                    });
                    res.added++;
                    addedHere++;
                }
            } catch (e) {
                res.failed.push(targets[t].name + ': ' + e.message);
            }

            if (addedHere > 0 || replace) { res.touched++; }
        }
        return res;
    }

    //-- Used to check if target has the same expression, calling the same char style
    function hasRule(style, rule) {
        var existing = style.nestedGrepStyles;
        for (var i = 0; i < existing.length; i++) {
            if (existing[i].grepExpression === rule.expression && existing[i].appliedCharacterStyle.id === rule.charStyle.id) {
                return true;
            }
        }
        return false;
    }

    //-- Alert telling user what happened
    function reportResult(res, choice) {
        if (!res) { return; }

        var lines = [];
        if (res.added === 0 && !choice.replace && !res.failed.length) {
            lines.push('No GREP styles were added. Every selected paragraph style already had ' +
                       (choice.rules.length === 1 ? 'this rule.' : 'these rules.'));
        } else {
            lines.push('Added ' + res.added + ' GREP style' + plural(res.added) + ' to ' +
                       res.touched + ' paragraph style' + plural(res.touched) + '.');
            if (res.skipped) { lines.push(res.skipped + ' already present and skipped.'); }
            if (res.removed) { lines.push(res.removed + ' existing GREP style' + plural(res.removed) + ' replaced.'); }
        }
        if (res.failed.length) {
            lines.push('');
            lines.push('These paragraph styles couldn\'t be updated:');
            lines.push(res.failed.join('\r'));
        }

        alert(brandedMessage((res.failed.length ? 'Finished With Errors!' : 'Done!') + '\r\r' + lines.join('\r')), SCRIPT_TITLE);
    }


    //====================================================================================================
    //-- Helpers
    //====================================================================================================

    //-- "Group / Subgroup / Style" for styles inside style groups
    function displayName(style) {
        var parts = [style.name];
        var p = style.parent;
        while (p && p.constructor.name === 'ParagraphStyleGroup') {
            parts.unshift(p.name);
            p = p.parent;
        }
        return parts.join(' / ');
    }

    //-- Return the character style name with its group path
    function charStyleName(cs) {
        try {
            var parts = [cs.name];
            var p = cs.parent;
            while (p && p.constructor.name === 'CharacterStyleGroup') {
                parts.unshift(p.name);
                p = p.parent;
            }
            return parts.join(' / ');
        } catch (e) {
            return '[None]';
        }
    }

    //-- Add author and version info to alerts and confirmation dialogs
    function brandedMessage(message) {
        return message + '\r\r' + BRANDING_BYLINE + '\r' + BRANDING_WEBSITE + ' | v' + SCRIPT_VERSION;
    }


    function plural(n) { return n === 1 ? '' : 's'; }

}());
