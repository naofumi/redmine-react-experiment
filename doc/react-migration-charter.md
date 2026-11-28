# React migration charter

Adopted 2026-11-21. Revisit after evaluating the issue list pilot.

## Purpose

Use this Redmine fork to learn how to convert a mature Rails application from ERB to React.

Reuse the current CSS, icons, labels, and layout. Small visual differences are acceptable when users can still rely on the same interactions.

## Project branch

Create migration branches from `codex/react-issue-workflows` and target it in every project pull request. Merge the experiment's work into this branch.

## Page ownership and navigation

The unit of migration is a **browser page at an existing Rails route**. Each migrated route returns a named Inertia page and its props. On a direct visit, Rails sends a document containing the assets and one Inertia root. On an Inertia visit, Rails sends the page name and props. The React page renders the visible screen, including its controls, using a shared React layout for project navigation, search, account menu, sidebar, flash messages, and title. Render in the browser. SEO and third-party plugin compatibility are outside the experiment.

| Route or interaction | Owner in this pilot | Behavior to preserve |
| --- | --- | --- |
| Global and project issue lists | Inertia `Issues/Index` | React renders the query controls, rows, sidebar, pagination, and export dialog. Filter, sort, and page changes use Inertia visits. Users can bookmark a result or return with Back. |

Rails owns routes, authentication, authorization, query interpretation, and CSV generation. It supplies the selected columns, rows, allowed filter choices, and navigation URLs. React owns the controls and their interaction state.

Use Inertia visits for filtering, sorting, pagination, and saved-query navigation. Use ordinary browser navigation for links to ERB pages and native requests for downloads.

## Compromises

Moving Redmine’s display formatting into React is a substantial piece of work. It requires tracing rules across Rails helpers and models, designing structured Inertia props for the values those rules need, and implementing and comparing the React output across locales, user settings, permissions, and custom fields.

We chose to defer that work for this iteration. Rails supplies display-ready text and small read-only HTML fragments through its existing formatters. This preserves familiar output while the list migrates, with the tradeoff that some presentation logic stays in Rails.

Prefer structured props and render plain text as React text. When a formatter needs HTML, keep the insertion within the React component that displays it and use the formatter’s escaped or sanitized output. React owns the surrounding layout and controls.

Each migration PR should document the Rails formatting or HTML it introduces into page props, where React renders the output, and why reuse is appropriate.

## Pilot workflow

Open a saved query with selected columns, change a filter or sort order, and paginate. Reopen the resulting URL and use the browser’s Back button. Compare the visible rows, column order, navigation, and CSV export with ERB. The workflow tests how Rails query state, the URL, and the rendered page work together.

## Verification and release

The [verification record](react-migration-verification.md) gives each step a pass condition and a place to record the ERB and React outcomes. Judge UI differences by their effect on completing the task. Pixel matching and a formal accessibility audit are outside the pilot scope.
