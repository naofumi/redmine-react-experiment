# frozen_string_literal: true

module IssueListMenuHelper
  def issue_list_menu
    [
      issue_menu_edit,
      issue_menu_field(l(:field_status), :status_id, issue_menu_records(@allowed_statuses)),
      issue_menu_field(l(:field_tracker), :tracker_id, issue_menu_records(@trackers)),
      *issue_menu_optional_fields,
      *@options_by_custom_field.map {|field, options| issue_menu_custom_field(field, options)},
      issue_menu_add_watchers,
      issue_menu_watch,
      issue_menu_filter,
      *issue_menu_issue_links,
      issue_menu_delete
    ].compact
  end

  private

  def issue_menu_link(label, href, icon: nil, **options)
    {label: label, href: href, icon: ("#{asset_path(sprite_source(icon))}#icon--#{icon}" if icon), **options}
  end

  def issue_menu_edit
    href = @issue ? edit_issue_path(@issue) : bulk_edit_issues_path(ids: @issue_ids, back_url: @back)
    issue_menu_link(l(@issue ? :button_edit : :label_bulk_edit), href, icon: 'edit', disabled: !@can[:edit])
  end

  def issue_menu_records(records)
    Array(records).map {|record| [record.name, record.id]}
  end

  def issue_menu_field(label, attribute, options, disabled: !@can[:edit])
    return if options.empty?

    children = options.map do |caption, value|
      current = @issue.public_send(attribute) if @issue
      selected = @issue.present? && (value == 'none' ? current.nil? : current == value)
      issue_menu_update(caption, {attribute => value}, selected: selected, disabled: disabled)
    end
    {label: label, children: children}
  end

  def issue_menu_update(label, attributes, selected:, disabled: false)
    href = _bulk_update_issues_path(@issue, ids: @issue_ids, issue: attributes, back_url: @back)
    issue_menu_link(label, href, method: 'patch', selected: selected, disabled: disabled || selected)
  end

  def issue_menu_optional_fields
    actions = []
    if @safe_attributes.include?('priority_id')
      actions << issue_menu_field(l(:field_priority), :priority_id, issue_menu_records(@priorities),
                                  disabled: !@can[:edit] || @issues.any?(&:priority_derived?))
    end
    if @safe_attributes.include?('fixed_version_id') && @versions.present?
      versions = @versions.sort.map do |version|
        name = version.project == @project ? version.name : "#{version.project} - #{version.name}"
        [name, version.id]
      end
      actions << issue_menu_field(l(:field_fixed_version), :fixed_version_id, versions + [[l(:label_none), 'none']])
    end
    if @safe_attributes.include?('assigned_to_id') && @assignables.present?
      users = issue_menu_records(@assignables)
      if @assignables.include?(User.current)
        users.unshift(["<< #{l(:label_me)} >>", User.current.id])
      end
      actions << issue_menu_field(l(:field_assigned_to), :assigned_to_id, users + [[l(:label_nobody), 'none']])
    end
    if @safe_attributes.include?('category_id') && @project && @project.issue_categories.any?
      categories = issue_menu_records(@project.issue_categories)
      actions << issue_menu_field(l(:field_category), :category_id, categories + [[l(:label_none), 'none']])
    end
    if @safe_attributes.include?('done_ratio') && Issue.use_field_for_done_ratio?
      values = (0..100).step(Setting.issue_done_ratio_interval.to_i).map {|value| ["#{value}%", value]}
      actions << issue_menu_field(l(:field_done_ratio), :done_ratio, values,
                                  disabled: !@can[:edit] || @issues.any?(&:done_ratio_derived?))
    end
    actions
  end

  def issue_menu_custom_field(field, options)
    values = options.map {|label, value| [label, value || label]}
    values << [l(:label_none), '__none__'] unless field.is_required?
    children = values.map do |label, value|
      issue_menu_update(label, {custom_field_values: {field.id => value}},
                        selected: @issue.present? && @issue.custom_field_value(field) == value)
    end
    {label: field.name, cssClass: field.css_classes, children: children}
  end

  def issue_menu_add_watchers
    return unless @can[:add_watchers]

    selection = {object_type: 'issue', object_id: @issue_ids}
    add = issue_menu_link(l(:button_add), new_watchers_path(selection), icon: 'add', kind: 'add-watchers',
                         submitUrl: watchers_path(selection))
    {label: l(:label_issue_watchers), children: [add]}
  end

  def issue_menu_watch
    return unless User.current.logged?

    watched = Watcher.any_watched?(@issues, User.current)
    issue_menu_link(
      l(watched ? :button_unwatch : :button_watch),
      watch_path(object_type: 'issue', object_id: @issue_ids),
      icon: watched ? 'unwatch' : 'watch', kind: 'watch', method: watched ? 'delete' : 'post',
      cssClass: "#{watcher_css(@issues)} icon-#{watched ? 'fav' : 'fav-off'}"
    )
  end

  def issue_menu_filter
    return if @issue

    href = _project_issues_path(@project, set_filter: 1, status_id: '*', issue_id: @issue_ids.join(','), c: @columns,
                                ui: ('react' if @project))
    issue_menu_link(l(:button_filter), href, icon: 'list', kind: ('visit' if @project))
  end

  def issue_menu_issue_links
    if @issue
      actions = []
      actions << issue_menu_link(l(:button_log_time), new_issue_time_entry_path(@issue), icon: 'time-add') if @can[:log_time]
      actions << issue_menu_link(l(:button_add_subtask), url_for_new_subtask(@issue), icon: 'add') if @can[:add_subtask]
      actions << issue_menu_link(l(:button_copy_link), issue_url(@issue), icon: 'copy-link', kind: 'copy-link')
      actions << issue_menu_link(l(:button_copy), project_copy_issue_path(@project, @issue), icon: 'copy', disabled: !@can[:copy])
      actions
    else
      link = _project_issues_url(@project, set_filter: 1, status_id: '*', issue_id: @issue_ids.join(','))
      [
        issue_menu_link(l(:button_copy_link), link, icon: 'copy-link', kind: 'copy-link'),
        issue_menu_link(l(:button_copy), bulk_edit_issues_path(ids: @issue_ids, copy: '1', back_url: @back),
                        icon: 'copy', disabled: !@can[:copy])
      ]
    end
  end

  def issue_menu_delete
    return unless @include_delete

    label = l(:button_delete_object, object_name: l(@issue ? :label_issue : :label_issue_plural)).capitalize
    issue_menu_link(label, issues_path(ids: @issue_ids, back_url: @back), icon: 'del', method: 'delete',
                    confirmation: issues_destroy_confirmation_message(@issues), disabled: !@can[:delete])
  end
end
