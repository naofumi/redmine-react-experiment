# frozen_string_literal: true

module IssueListChromeHelper
  private

  def issue_list_chrome
    user = User.current
    {
      appTitle: Setting.app_title,
      projectName: @project.name,
      ancestors: @project.ancestors.visible.map {|project| {name: project.name, href: project_path(project, jump: current_menu_item)}},
      topMenu: issue_list_menu(:top_menu),
      accountMenu: issue_list_menu(:account_menu),
      projectMenu: issue_list_menu(:project_menu, @project),
      user: (issue_list_account(user) if user.logged?),
      search: issue_list_search,
      flash: flash.to_hash.filter_map {|kind, text| {kind: kind, text: strip_tags(text)} if text.is_a?(String)},
      warning: (l(:text_project_closed) unless @project.active?),
      sidebarStorageKey: "redmine-sidebar-state-action-#{action_name}-controller-#{controller_name}",
      footer: {name: Redmine::Info.app_name, href: Redmine::Info.url},
      labels: {
        general: l(:label_general),
        project: l(:label_project),
        profile: l(:label_profile),
        sidebar: l(:label_query_plural)
      },
      icons: {
        account: issue_list_icon('angle-down'),
        collapse: issue_list_icon('chevrons-right'),
        expand: issue_list_icon('chevrons-left')
      }
    }
  end

  def issue_list_menu(menu, project = nil)
    menu_items_for(menu, project).map {|node| issue_list_menu_item(node, project)}
  end

  def issue_list_menu_item(node, project)
    caption, url, active = extract_node_details(node, project)
    options = node.html_options(selected: active)
    inertia = project.present? && node.name == :issues
    href = inertia ? project_issues_path(project, ui: 'react') : (url_for(use_absolute_controller(url)) if url.present?)
    {
      name: node.name,
      label: caption,
      href: href,
      active: active,
      inertia: inertia,
      cssClass: options[:class],
      id: options[:id],
      method: options[:method],
      target: options[:target],
      rel: options[:rel],
      accessKey: options[:accesskey],
      children: node.children.filter_map do |child|
        issue_list_menu_item(child, project) if allowed_node?(child, User.current, project)
      end
    }
  end

  def issue_list_account(user)
    {
      name: user.name,
      login: user.login,
      initials: user.initials,
      avatarUrl: avatar_image_url(user),
      avatarClass: "avatar #{User::LABEL_BY_STATUS[user.status]} avatar-color-#{user.id % 16}"
    }
  end

  def issue_list_search
    jump_box = Redmine::ProjectJumpBox.new(User.current)
    groups = [
      [l(:label_optgroup_bookmarks), jump_box.bookmarked_projects],
      [l(:label_optgroup_recents), jump_box.recently_used_projects],
      [l(:label_project_all), projects_for_jump_box]
    ]

    {
      label: l(:label_search),
      url: search_path(id: @project),
      link: search_path(id: @project, scope: default_search_project_scope),
      scope: default_search_project_scope,
      section: controller.default_search_scope,
      searchKey: accesskey(:search),
      inputKey: accesskey(:quick_search),
      icon: issue_list_icon('search'),
      suggestions: autocomplete_data_sources(@project),
      jump: {
        label: l(:label_jump_to_a_project),
        allLabel: l(:label_project_all),
        allUrl: projects_path(jump: current_menu_item),
        searchUrl: autocomplete_projects_path(jump: current_menu_item),
        resultLabel: l(:label_result_plural),
        emptyLabel: l(:label_no_data),
        groups: groups.filter_map do |label, projects|
          next if projects.empty?

          {label: label, projects: projects.map do |project|
            {name: project.name, href: project_path(project, jump: current_menu_item), selected: project == @project}
          end}
        end
      }
    }
  end

  def issue_list_icon(name)
    "#{asset_path(sprite_source(name))}#icon--#{name}"
  end
end
