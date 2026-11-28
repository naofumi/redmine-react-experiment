# frozen_string_literal: true

module IssueListExportHelper
  private

  def issue_list_exports
    return unless @issues

    key = User.current.atom_key
    query_params = request.query_parameters.except('page', 'format', 'ui', 'key')
    feed_options = {query_id: @query.to_param, key: key, format: :atom}
    payload = {
      label: l(:label_export_to),
      atomUrl: project_issues_path(@project, format: :atom, params: query_params.merge('key' => key)),
      feeds: [
        {title: l(:label_issue_plural), href: project_issues_path(@project, feed_options)},
        {title: l(:label_changes_details), href: url_for(feed_options.merge(controller: 'journals', action: 'index', project_id: @project))}
      ]
    }
    if export_allowed?(:export_issues, @query.base_scope)
      payload[:pdfUrl] = project_issues_path(@project, format: :pdf, params: query_params)
      payload[:csv] = issue_list_csv_export
    end
    payload
  end

  def issue_list_csv_export
    limit = Setting.issues_export_limit.to_i
    {
      action: project_issues_path(@project, format: :csv),
      fields: query_definition_fields(@query, columns: @query.inline_columns) + [['query_name', @query.name]],
      blocks: @query.available_block_columns.map do |column|
        {label: column.caption, name: column.name, selected: @query.has_column?(column)}
      end,
      encodings: export_csv_encodings,
      separators: export_csv_separators,
      separator: l(:general_csv_separator),
      warning: ("#{l(:setting_issues_export_limit)}: #{limit}" if @issue_count > limit),
      labels: {
        title: l(:label_export_options, export_format: 'CSV'),
        selected: l(:description_selected_columns), all: l(:description_all_columns),
        checkAll: l(:button_check_all), uncheckAll: l(:button_uncheck_all),
        encoding: l(:label_encoding), separator: l(:label_fields_separator),
        export: l(:button_export), cancel: l(:button_cancel)
      }
    }
  end
end
