# Webcraft M0 — Dock Position Menu Dismissal & Keyboard Focus

- Date: 2026-11-17
- Base: `test/m0-zen-download-zoom-20261117` at `45b7fa4`
- Branch: `fix/m0-dock-chooser-dismiss-20261117`
- Scope: Workbench UI-only M0 bug; no document format, history journal, imported resources, main branch or M1 model changes.

## Confirmed regression before the fix

Opening a panel's `停靠位置` chooser created `.dock-chooser` without an outside-click or Escape dismissal handler. Users could close it only by pressing the position button again or choosing an action. A new Chrome native-key regression failed **1 !== 0** after Escape.

A second focus-specific test exercised the actual visible `.dock-group-position` control in a tabbed dock. With Escape focus on that control, Chrome delivered keydown to the **window capture** phase but not the later document listener. The original document-level dismissal was therefore insufficient for this real UI path.

## Surgical repair in `src/workspace-layout.js`

- Centralized `closeChoosers()` updates the trigger's `aria-expanded=false`, removes the popup and optionally restores focus to its visible originating button.
- The position button now exposes `aria-haspopup` and `aria-expanded`, updated on opening and closing.
- Escape dismissal listens on the **window capture phase** and stops the event only while a chooser is actually open. The established dock-drag Escape handler retains its pre-existing registration priority.
- Capture-phase document `pointerdown` outside a chooser or its position opener dismisses the menu. Internal click targets keep working.
- Opening a position chooser for another panel closes the previous chooser, avoiding overlapping or orphaned position menus.
- Choosing a dock position or tab/stack/icon layout closes the chooser through the same cleanup path.
- `destroy()` unregisters both new global listeners to avoid reopening duplicate handlers after project changes.

## Automated verification

`tests/m0-dock-viewport.mjs` was expanded from **30 to 34 checks**, including:
1. Native Chrome/Edge Escape from the visible bottom docking bar, verifying chooser dismissal, focus restoration and `aria-expanded`.
2. **Native CDP pointerdown** outside the chooser, verifying dismissal without needing a second click on the opener.
3. Opening another panel chooser, verifying only one remains and previous `aria-expanded` clears.
4. Choosing `浮动窗口` then returning the floating layers panel to the left; verifying both actions and chooser cleanup.

### PASS results

- Chrome, nominal 800×650 window: **34/34**.
- Edge, nominal 800×650 window: **34/34**.
- Chrome, CDP simulated 125% effective viewport (640×520 CSS px, deviceScaleFactor 1.25): **34/34**.
- Chrome, blank canvas, shape insert and document reopen: **12/12**.
- Chrome, fresh local server 43156, fixture A/B/C import/edit/undo/save/export/multi-page: **18/18**.
- Edge, same fresh local server 43156, A/B/C workflow: **18/18**.
- Node unit and contract tests: **222/222**; build **PASS**.

### Known unexplained older-server event

On previously long-running server `127.0.0.1:43155`, Chrome's first A/B/C acceptance run resulted **17/18**, with the FIX-B `about.html` selector set to about but the iframe still showing `index.html` before the timeout. The editor status displayed “已保存到本地”. This was not reproduced on a **new** server instance at port 43156: both Chrome and Edge passed 18/18 there.

The old-server outcome is a **tracked intermittent failure / unconfirmed cause**, possibly related to preview-session lifecycle (see existing M0-RISK-07), **not** evidence that the position-menu repair caused it and **not** proof that the preview/session problem is solved. Do not silently erase this failure; rerun extended continuous-session tests separately.

## Remaining M0 constraints

- Actual independent five-task designer GUI usability evaluation with continuous recording remains NOT_RUN.
- Physical Windows 125% operating-system DPI remains NOT_RUN; CDP deviceScaleFactor is not equivalent.
- User opted to accept **Chrome and Edge** as the required browsers; Zen/Firefox no longer gate M0 sign-off.
- Leave PR Draft, do not merge into `main`, do not begin M1 before final M0 acceptance.
