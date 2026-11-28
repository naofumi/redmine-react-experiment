# frozen_string_literal: true

module IssueListQueryHelper
  private

  def issue_list_query_form
    filters, groups = query_filter_choices(@query)
    available_filters = @query.available_filters_as_json
    {
      action: project_issues_path(@project),
      clearUrl: project_issues_path(@project, set_filter: 1, sort: '', ui: 'react'),
      sort: @query.sort_criteria.to_param,
      saved: @query.persisted?,
      type: @query.type,
      management: issue_list_query_management,
      filters: {
        options: filters,
        groups: groups,
        definitions: available_filters.transform_values do |definition|
          name = definition.fetch('name')
          definition.merge(valueLabel: l(:label_issue_list_filter_value, name: name),
                           secondValueLabel: l(:label_issue_list_second_filter_value, name: name))
        end,
        active: @query.filters.filter_map do |field, data|
          {field: field, operator: data[:operator], values: data[:values]} if available_filters.key?(field)
        end,
        operators: Query.operators_by_filter_type,
        operatorLabels: Query.operators_labels,
        source: queries_filter_path(project_id: @project, type: @query.type),
        labels: {
          add: l(:label_filter_add),
          multiple: l(:label_issue_list_multiple_values),
          days: l(:label_day_plural),
          loading: l(:label_loading),
          error: l(:error_issue_list_filter_values),
          retry: l(:button_issue_list_retry)
        }
      },
      options: issue_list_query_options,
      labels: {
        filters: l(:label_filter_plural), options: l(:label_options),
        apply: l(:button_apply), clear: l(:button_clear)
      },
      icons: %w(angle-down angle-right arrow-narrow-right arrow-narrow-left checked reload save edit del toggle-plus toggle-minus).
        index_with {|name| issue_list_icon(name)}
    }
  end

  def issue_list_query_options
    {
      available: query_available_inline_columns_options(@query),
      selected: query_selected_inline_columns_options(@query),
      groupBy: @query.group_by.to_s,
      groupable: @query.groupable_columns.map {|column| [column.caption, column.name]},
      blocks: @query.available_block_columns.map do |column|
        {label: column.caption, name: column.name, selected: @query.has_column?(column)}
      end,
      totals: @query.available_totalable_columns.map do |column|
        {label: column.caption, name: column.name, selected: @query.totalable_columns.include?(column)}
      end,
      labels: {
        columns: l(:field_column_names),
        available: l(:description_available_columns),
        selected: l(:description_selected_columns),
        group: l(:field_group_by),
        show: l(:button_show),
        totals: l(:label_total_plural),
        add: l(:button_add),
        remove: l(:button_remove),
        top: l(:button_issue_list_move_top),
        up: l(:button_issue_list_move_up),
        down: l(:button_issue_list_move_down),
        bottom: l(:button_issue_list_move_bottom)
      }
    }
  end

  def issue_list_query_management
    if @query.new_record? && User.current.allowed_to?(:save_queries, @project, global: true)
      {save: {href: new_project_query_path(@project), label: l(:button_save_object, object_name: l(:label_query)).capitalize}}
    elsif @query.persisted? && @query.editable_by?(User.current)
      {
        edit: {href: edit_query_path(@query), label: l(:button_edit_object, object_name: l(:label_query)).capitalize},
        delete: {href: query_path(@query), label: l(:button_delete_object, object_name: l(:label_query)).capitalize},
        confirm: l(:text_are_you_sure)
      }
    end
  end
end
