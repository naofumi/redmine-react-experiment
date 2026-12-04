# Standalone React issue list

This experiment tests how much of Redmine’s project issue list can be rebuilt as a standalone React page using Redmine’s existing JSON responses. It starts at the same Redmine revision as the earlier migration, `0b57b6a87`. The classic eCookbook issue list is the reference for rows, saved columns, sorting, permissions, and navigation.

## Design

React renders the entire preview and owns its navigation, menu structure, and display rules. Rails serves the initial document that loads React. Page data arrives as JSON. The preview lives at `/react/projects/ecookbook/issues`.

Redmine’s existing issue and query responses have most of the data needed for rows and saved-query links. Its public API deliberately uses separate authentication from the browser session. The preview uses read-only routes that share the existing controllers and JSON templates with normal Redmine session authentication. The public API keeps its existing authentication behavior.

The settings endpoint supplies gaps in those responses, including the selected columns, effective sort, and project capabilities. React defines the menu and uses the project’s wiki state and the viewer’s permission to decide whether to show that tab. Rails still enforces permissions when users request issues and wiki pages. The URL carries the saved query, sort, and page so bookmarks and browser history can restore the same view.

## Implementation slices

| Slice | Scope | Evidence |
| --- | --- | --- |
| 1. Saved-query workflow | Open a saved query, render its columns, sort and paginate, and reopen the URL. Include a Wiki tab that depends on the viewer’s permission. | Compare the React and classic rows and test both a manager and a restricted user in the browser. |
| 2. Display rules | Exercise grouping, whole-query totals, and a rich-text description containing a Redmine issue reference. | Compare both screens and record data the public APIs lack, including any limitations of the rich-text renderer. |

Further parity work includes the filter builder, editing query options, saved-query editing, exports, bulk actions, and the full global navigation.

## Local verification

With Node 22, run `yarn install --frozen-lockfile`, `yarn build`, and `yarn typecheck`. Start Rails, sign in, and open the preview URL with an existing issue query. Run `bin/rails test test/system/standalone_issue_list_test.rb` for UI verification.

The first slice passed the Chrome system tests and the existing issue and query API regression tests. The run covered 94 tests with 519 assertions. One existing API test was excluded because its fixture needs Subversion. Chrome 158 also required a local Capybara compatibility adjustment for test cleanup.

The first slice supports the columns provided by the existing issue JSON response. Unsupported cells display a dash.

## Findings from the display slice

Rails already calculates group membership, counts, and totals for the complete visible result set. The preview exposes those values as JSON alongside the existing paginated issue records. React draws the group headings and formats the totals. Computing totals from the records the browser has loaded would give the wrong result for a multi-page query.

The issue response already includes raw descriptions. For this slice, React renders paragraphs, bold text, inline code, and simple issue references. Rails supplies which reference targets the viewer can see. References outside the viewer’s permissions remain text. Full parity with Redmine’s text formatter, including rich wiki syntax and macros, remains outside the verified scope.

The second slice passed 96 tests with 558 assertions, using the same Chrome adjustment and excluding the same Subversion test. The browser checks compare grouped rows and totals on both pages, follow browser history, and verify that the restricted user sees the same rows and totals as in the classic list. A description links to a private issue for the manager and shows the same reference as plain text for the restricted user.
