# React migration verification record

Use this record to answer two questions from the [charter](react-migration-charter.md). Can a user complete the same work in React? What did it take to move that workflow out of ERB?

## How to record a run

Before changing a workflow, run the steps on ERB and fill in the baseline column. Run them again on React from the same starting data. For each step, record the actual outcome and link the smallest piece of evidence that demonstrates it. For example, record the ordered issue IDs when checking a sort and the headers and row values when checking CSV export. A screenshot is useful when the location of a control affects the task.

Use **Untested** until the comparison has been run, **Pass** when the criterion holds, **Accepted difference** for an intentional change with a recorded reason and user impact, and **Regression** for an unintended loss of behavior. When a criterion changes, date the change and record why. Add rows in the same format before implementing later workflows.

## Issue list baseline

Use a saved query with identifiable columns and enough matching issues for two pages, including after filtering. Include an issue visible to only one of the two roles. Record the query, page size, and export limit. Use an unambiguous sort, such as issue ID.

The ERB run used the public **Migration list** query in the eCookbook project with Manager (`jsmith`) and Developer (`dlopper`). The query starts with `#`, Subject, and Tracker columns, ascending issue IDs, two issues per page, and a CSV export limit of 10. The five test issues are Delta (#15), Bravo (#16), Alpha (#17), private Charlie (#18), and Echo (#19). Bravo uses Feature request and the others use Bug. The issue IDs come from the SQLite fixture runs. [Baseline tests](https://github.com/naofumi/redmine-react-experiment/pull/1)

| Step | Pass condition | ERB baseline | React outcome and evidence | Verdict |
| --- | --- | --- | --- | --- |
| L1. Open the saved query under each role | The same bookmark opens the query. Headers appear in the saved order. The first page contains the expected issue IDs for each role, including the visibility difference. | Both roles saw #15, #16 on page one and the saved column order. The Manager saw #17, #18 on page two, five issues total. The Developer saw #17, #19 on page two, four issues total. | The React list showed the same column order, page-two rows and counts for both roles. The manager could see private Charlie and the developer could not. [Browser tests](../test/system/issue_list_migration_test.rb) | Pass |
| L2. Apply a filter and change the sort | The active filter and sort are visible. The count and ordered issue IDs match the ERB result for those choices. | Applying Bug produced four rows with #15, #17 on page one. Sorting Subject ascending moved #17, #18 to page one. | Sorting a saved query by Subject showed Alpha and Bravo in that order on page one. Applying filters in React is pending. [Browser tests](../test/system/issue_list_migration_test.rb) | Untested |
| L3. Go to page two, open an issue, then use Back | Page two has the expected IDs. Back returns to that page with the same filter, sort, columns, and rows. | Page two showed #15, #19 and the range 3–4 of 4. Opening #15 and clicking Back restored the same list URL, rows, filter, sort and columns. | Opening an issue from page two and using Back restored the React URL, rows, columns, and sort for the saved query. Recheck after the filter controls are available. [Browser tests](../test/system/issue_list_migration_test.rb) | Untested |
| L4. Reopen the list URL | Opening the copied URL in a fresh signed-in session reproduces ERB’s behavior for that URL. Record which choices the URL restores and which depend on session state. | A fresh session resolved the saved-query URL and page number to #17, #18. The copied filtered URL restored #15, #19 with Bug, Subject ascending, and the selected columns. The bare project issues URL reused the active query within the session and lost the Bug filter after sign-out. | A direct React saved-query URL opened page two in a fresh Developer session. Reopening an ad hoc filtered URL remains part of L4. [Browser tests](../test/system/issue_list_migration_test.rb) | Untested |
| L5. Export selected columns from page two | With the same export options, the parsed CSV has the same headers, ordered issue IDs, and values as ERB across the filtered results. Include a matching issue from page one in the comparison. | CSV had `#`, Subject, and Tracker headers. Rows were #17 Alpha, #18 Charlie, #15 Delta, #19 Echo in that order. All four had Tracker Bug. | Pending | Untested |

The listing-only baseline run passed two browser tests with 75 assertions. The local run used a temporary Capybara compatibility adjustment for Chrome 158. [Baseline tests](https://github.com/naofumi/redmine-react-experiment/pull/1)

## Evaluate the React list

| Check | Completion criterion | Evidence | Status |
| --- | --- | --- | --- |
| Review data and behavior ownership | Trace a saved query from URL to displayed rows and CSV. Identify what Rails computes, what React renders, and how the list's controls use the response. | Pending | Untested |
| Verify Inertia navigation | Open the project issue list directly and confirm the route serves `Issues/Index`. Sort and paginate. Check that Inertia updates the rows and URL within the same browser document. | The React list switched sort and page without reloading. The browser test checks the document identity across both visits. [Browser tests](../test/system/issue_list_migration_test.rb) | Pass |
| Verify the surrounding page | On the React list, check the project tabs, permitted toolbar links, search, and account menu. Open a saved query from the desktop sidebar and the mobile menu. | The sidebar selected the query and updated the rows in the same browser document. Search, project quick jump, and sign-out used the existing Rails destinations. The mobile menu closed after query selection. [Browser tests](../test/system/issue_list_migration_test.rb) | Pass |
