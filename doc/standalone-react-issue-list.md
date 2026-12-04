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

The first slice supports the columns provided by the existing issue JSON response. Unsupported cells display a dash. The grouping, totals, and rich-text slice is planned.
