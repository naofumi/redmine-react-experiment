# frozen_string_literal: true

module IssueListHelper
  include IssueListChromeHelper
  include IssueListQueryHelper

  def issue_list_props
    {
      title: @query.new_record? ? l(:label_issue_plural) : @query.name,
      chrome: issue_list_chrome,
      toolbar: issue_list_toolbar,
      queryForm: issue_list_query_form,
      sidebar: issue_list_saved_queries,
      description: @query.description.presence,
      message: l(:text_issue_list_react_preview),
      classicLabel: l(:label_issue_list_back_to_classic),
      classicUrl: project_issues_path(@project, params: request.query_parameters.except('ui')),
      errors: @query.errors.full_messages,
      warnings: @query.filter_warnings,
      noData: (@issues&.empty? ? l(:label_no_data) : nil),
      results: issue_list_results
    }
  end

  private

  def issue_list_saved_queries
    default_query = IssueQuery.default(project: @project)
    private_queries, shared_queries = sidebar_queries(IssueQuery, @project).partition(&:is_private?)
    [[l(:label_my_queries), private_queries], [l(:label_query_plural), shared_queries]].filter_map do |label, queries|
      next if queries.empty?

      links = queries.map do |query|
        active = query == @query
        default = query == default_query
        {
          label: query.name,
          description: query.description,
          href: project_issues_path(@project, ui: 'react', query_id: query),
          active: active,
          default: default,
          clearUrl: (project_issues_path(@project, ui: 'react', set_filter: 1, sort: '', without_default: (1 if default)) if active)
        }
      end
      {label: label, links: links}
    end
  end

  def issue_list_toolbar
    user = User.current
    addable = user.allowed_to?(:add_issues, @project, global: true)
    actions = [{label: l(:field_summary), href: project_issues_report_path(@project), icon: issue_list_icon('summary')}]
    if addable && user.allowed_to?(:import_issues, @project, global: true)
      actions << {label: l(:button_import), href: new_issues_import_path(project_id: @project), icon: issue_list_icon('import')}
    end
    if user.allowed_to?(:edit_project, @project) && authorize_for('projects', 'settings')
      actions << {label: l(:label_settings), href: settings_project_path(@project, tab: 'issues'), icon: issue_list_icon('settings')}
    end
    {
      newIssue: ({label: l(:label_issue_new), href: new_project_issue_path(@project), icon: issue_list_icon('add')} if
                 addable && Issue.allowed_target_trackers(@project).any?),
      actions: actions,
      label: l(:button_actions),
      actionsIcon: issue_list_icon('3-bullets'),
      clearLabel: l(:button_clear),
      clearIcon: issue_list_icon('clear-query')
    }
  end

  def issue_list_results
    return unless @issues&.any?

    {
      tableClass: @query.css_classes,
      columns: @query.inline_columns.map {|column| issue_list_column(column)},
      groups: issue_list_groups,
      totals: @query.totalable_columns.map {|column| total_tag(column, @query.total_for(column))},
      rowActions: issue_list_row_actions,
      pagination: issue_list_pagination
    }
  end

  def issue_list_row_actions
    {
      url: issues_context_menu_path,
      backUrl: request.original_fullpath,
      columns: @query.columns.map(&:name),
      icon: issue_list_icon('3-bullets'),
      submenuIcon: issue_list_icon('angle-right'),
      selectedIcon: issue_list_icon('checked'),
      labels: {
        actions: l(:button_actions), selectAll: l(:button_check_all), unselectAll: l(:button_uncheck_all),
        loading: l(:label_loading), error: l(:error_issue_list_action),
        watcherSearch: l(:label_user_search), watchers: l(:permission_add_issue_watchers),
        add: l(:button_add), cancel: l(:button_cancel), more: l(:label_show_more), empty: l(:label_no_data)
      }
    }
  end

  def issue_list_column(column)
    result = {name: column.name, caption: column.caption, cssClass: column.css_classes}
    if (sort = query_column_sort(@query, column))
      icon = sort[:icon]
      result[:sort] = {
        href: url_for(sort[:url]),
        title: sort[:link_options][:title],
        cssClass: sort[:link_options][:class],
        iconUrl: ("#{asset_path(sprite_source(icon))}#icon--#{icon}" if icon)
      }
    end
    result
  end

  def issue_list_groups
    groups = []
    grouped_issue_list(@issues, @query) do |issue, level, name, count, totals|
      if name || groups.empty?
        heading = {name: h(name), count: count, totals: h(totals)} if name
        groups << {key: issue.id, heading: heading, rows: []}
      end

      groups.last[:rows] << {
        id: issue.id,
        cssClass: issue.css_classes,
        level: level,
        cells: @query.inline_columns.map {|column| h(column_content(column, issue))},
        blocks: issue_list_blocks(issue)
      }
    end
    groups
  end

  def issue_list_blocks(issue)
    @query.block_columns.filter_map do |column|
      content = column_content(column, issue)
      if content.present?
        {
          name: column.name,
          cssClass: column.css_classes,
          caption: (column.caption if @query.block_columns.size > 1),
          content: h(content)
        }
      end
    end
  end

  def issue_list_pagination
    paginator = @issue_pages
    page_url = ->(page) { issue_list_url(paginator.page_param => page) if page }
    if paginator.multiple_pages?
      previous = {text: "« #{l(:label_previous)}", href: page_url.call(paginator.previous_page), accessKey: accesskey(:previous)}
      following = {text: "#{l(:label_next)} »", href: page_url.call(paginator.next_page), accessKey: accesskey(:next)}
    end
    per_page = per_page_options(paginator.per_page, paginator.item_count).map do |size|
      href = issue_list_url(per_page: size, paginator.page_param => nil) unless size == paginator.per_page
      {size: size, href: href}
    end
    before, after = l(:label_display_per_page, '%{links}').split('%{links}', 2)

    {
      previous: previous,
      next: following,
      pages: paginator.linked_pages.map {|page| {number: page, href: (page_url.call(page) unless page == paginator.page)}},
      items: "(#{paginator.first_item}-#{paginator.last_item}/#{paginator.item_count})",
      perPage: per_page,
      perPageBefore: before,
      perPageAfter: after
    }
  end

  def issue_list_url(changes)
    project_issues_path(@project, params: request.query_parameters.merge(changes.stringify_keys))
  end
end
