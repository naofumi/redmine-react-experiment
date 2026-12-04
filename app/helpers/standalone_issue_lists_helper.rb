# frozen_string_literal: true

module StandaloneIssueListsHelper
  HOUR_COLUMNS = [:spent_hours, :total_spent_hours, :estimated_hours, :total_estimated_hours, :estimated_remaining_hours].freeze

  def standalone_issue_display(query, issues, descriptions:)
    {
      groups: standalone_issue_groups(query, issues),
      visibleReferences: descriptions ? standalone_visible_issue_references(issues) : []
    }
  end

  def standalone_issue_totals(totals)
    totals.map do |column, value|
      {label: column.caption, value: value, hours: HOUR_COLUMNS.include?(column.name)}
    end
  end

  private

  def standalone_issue_groups(query, issues)
    return {} unless query.grouped?

    column = query.group_by_column
    counts = query.result_count_by_group || {}
    totals = query.totals_by_group
    issues.chunk {|issue| [column.group_value(issue)]}.each_with_object({}) do |(key, rows), groups|
      group = key.first
      label = group.blank? && group != false ? "(#{l(:label_blank_value)})" : format_object(group, html: false)
      groups[rows.first.id] = {
        label: label.to_s,
        count: counts[group],
        totals: standalone_issue_totals(totals.map {|total_column, values| [total_column, values[group] || 0]})
      }
    end
  end

  def standalone_visible_issue_references(issues)
    ids = issues.flat_map {|issue| issue.description.to_s.scan(/#([1-9]\d{0,17})\b/).flatten}.uniq
    ids.empty? ? [] : Issue.visible.where(:id => ids).ids
  end
end
