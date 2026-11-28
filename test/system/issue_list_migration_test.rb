# frozen_string_literal: true

require 'csv'
require_relative '../application_system_test_case'

class IssueListMigrationTest < ApplicationSystemTestCase
  setup do
    @project = Project.find(1)
    @manager = User.find_by!(login: 'jsmith')
    @bug = Tracker.find_by!(name: 'Bug')
    @feature = Tracker.find_by!(name: 'Feature request')
    @delta = list_issue('Delta', @bug)
    @bravo = list_issue('Bravo', @feature)
    @alpha = list_issue('Alpha', @bug)
    @charlie = list_issue('Charlie', @bug, private_issue: true)
    @echo = list_issue('Echo', @bug)
    @query = IssueQuery.create!(
      name: 'Migration list', user: @manager, visibility: Query::VISIBILITY_PUBLIC,
      project: @project, filters: {'subject' => {operator: '~', values: ['Migration list']}},
      column_names: [:id, :subject, :tracker], sort_criteria: [['id', 'asc']]
    )
    Setting.per_page_options = '2, 25'
    Setting.issues_export_limit = '10'
  end

  test 'L1 saved query keeps columns and restricts private rows by role' do
    Capybara.using_session(:list_manager) do
      log_user('jsmith', 'jsmith')
      visit list_url
      assert_text 'Migration list'
      assert_columns
      assert_rows @delta, @bravo
      assert_selector '.pagination .items', exact_text: '(1-2/5)'
      within('.pagination') {click_link '2'}
      assert_rows @alpha, @charlie
    end

    Capybara.using_session(:list_developer) do
      log_user('dlopper', 'foo')
      visit list_url
      assert_columns
      assert_rows @delta, @bravo
      assert_selector '.pagination .items', exact_text: '(1-2/4)'
      within('.pagination') {click_link '2'}
      assert_rows @alpha, @echo
      assert_selector '.pagination .items', exact_text: '(3-4/4)'
      assert_no_selector "#issue-#{@charlie.id}"
    end
  end

  test 'L2-L5 filter sort paginate use history reopen and export' do
    log_user('jsmith', 'jsmith')
    visit list_url
    find('#filters legend').click
    select 'Tracker', from: 'Add filter'
    select 'Bug', from: 'values_tracker_id_1'
    within('#query_form') {click_link 'Apply'}

    assert_rows @delta, @alpha
    assert_select 'values_tracker_id_1', selected: 'Bug'
    assert_selector '.pagination .items', exact_text: '(1-2/4)'
    within('table.issues thead') {click_link 'Subject'}
    assert_rows @alpha, @charlie
    assert_selector 'th.subject a.sort.asc'
    assert_columns

    within('.pagination') {click_link '2'}
    assert_rows @delta, @echo
    assert_selector '.pagination .items', exact_text: '(3-4/4)'
    filtered_url = page.current_url
    within("#issue-#{@delta.id}") {click_link @delta.subject}
    assert_current_path issue_path(@delta)
    page.go_back
    assert_current_path filtered_url, url: true
    assert_rows @delta, @echo
    assert_columns
    assert_select 'values_tracker_id_1', selected: 'Bug'
    assert_selector 'th.subject a.sort.asc'

    within('p.other-formats') {click_link 'CSV'}
    within('#csv-export-form') do
      assert_field 'Selected Columns', checked: true
      click_button 'Export'
    end
    exported = CSV.read(downloaded_file('*.csv'), headers: true, encoding: 'bom|utf-8')
    assert_equal ['#', 'Subject', 'Tracker'], exported.headers
    expected = [@alpha, @charlie, @delta, @echo]
    assert_equal expected.map {|issue| issue.id.to_s}, exported['#']
    assert_equal expected.map(&:subject), exported['Subject']
    assert_equal ['Bug'], exported['Tracker'].uniq

    visit project_issues_path(@project)
    assert_rows @alpha, @charlie
    assert_select 'values_tracker_id_1', selected: 'Bug'

    Capybara.using_session(:list_fresh) do
      log_user('jsmith', 'jsmith')
      visit list_url(page: 2)
      assert_columns
      assert_rows @alpha, @charlie
      visit filtered_url
      assert_rows @delta, @echo
      assert_columns
      assert_select 'values_tracker_id_1', selected: 'Bug'
      assert_selector 'th.subject a.sort.asc'
      visit project_issues_path(@project)
      assert_rows @alpha, @charlie

      sign_out_user
      log_user('jsmith', 'jsmith')
      visit project_issues_path(@project)
      assert_no_field 'values_tracker_id_1'
    end
  end

  test 'the React preview switch preserves the saved query and page' do
    log_user('jsmith', 'jsmith')
    classic_url = list_url(page: 2, sort: 'id:asc')
    visit classic_url
    assert_rows @alpha, @charlie

    click_link 'Try React list'
    assert_current_path list_url(page: 2, sort: 'id:asc', ui: 'react')
    assert_text 'Migration list'
    assert_columns
    assert_rows @alpha, @charlie
    assert_selector '.pagination .items', exact_text: '(3-4/5)'

    click_link 'Back to classic list'
    assert_current_path classic_url
    assert_columns
    assert_rows @alpha, @charlie
  end

  test 'React saved queries preserve role visibility, sorting and page history' do
    Capybara.using_session(:react_list_manager) do
      log_user('jsmith', 'jsmith')
      visit list_url(ui: 'react')
      assert_rows @delta, @bravo
      assert_columns
      page.execute_script('window.issueListDocument = document')

      within('table.issues thead') {click_link 'Subject'}
      assert_rows @alpha, @bravo
      assert_selector 'th.subject a.sort.asc'

      within('.pagination') {click_link '2'}
      assert_rows @charlie, @delta
      assert_selector '.pagination .items', exact_text: '(3-4/5)'
      assert page.evaluate_script('window.issueListDocument === document')
      react_url = page.current_url

      within("#issue-#{@delta.id}") {click_link @delta.subject}
      assert_current_path issue_path(@delta)
      page.go_back
      assert_current_path react_url, url: true
      assert_rows @charlie, @delta
      assert_columns
      assert_selector 'th.subject a.sort.asc'
    end

    Capybara.using_session(:react_list_developer) do
      log_user('dlopper', 'foo')
      visit list_url(ui: 'react', page: 2)
      assert_rows @alpha, @echo
      assert_columns
      assert_selector '.pagination .items', exact_text: '(3-4/4)'
      assert_no_selector "#issue-#{@charlie.id}"
    end
  end

  test 'React chrome links to project tools and opens saved queries with Inertia' do
    log_user('jsmith', 'jsmith')
    visit project_issues_path(@project, ui: 'react')

    assert_selector '#header h1', text: @project.name
    assert_selector '#main-menu a.issues.selected', text: 'Issues'
    assert_link 'Overview', href: project_path(@project)
    assert_selector '#footer a', text: 'Redmine'
    within('#top-menu') do
      assert_link 'My page'
      assert_no_link 'Administration'
    end
    within('.issue-list-toolbar') do
      assert_link 'New issue', href: new_project_issue_path(@project)
      find('summary[aria-label="Actions"]').click
      assert_link 'Summary', href: project_issues_report_path(@project)
    end

    page.execute_script('window.issueListDocument = document')
    within('#sidebar') {click_link @query.name}
    assert_current_path list_url(ui: 'react')
    assert_selector '#sidebar a.query.selected', text: @query.name
    assert_rows @delta, @bravo
    assert page.evaluate_script('window.issueListDocument === document')

    find('#sidebar-switch-button').click
    assert_no_selector '#sidebar-wrapper', visible: true
    find('#sidebar-switch-button').click
    assert_selector '#sidebar-wrapper', visible: true

    within('#account') do
      find('summary').click
      assert_text '@jsmith'
      click_button 'Sign out'
    end
    assert_current_path home_path
    assert_selector "#account a[href='#{signin_path}']"
  end

  test 'React project search and quick jump keep the Rails destinations' do
    other_project = Project.generate!(name: 'Other portfolio project', is_public: true)
    log_user('jsmith', 'jsmith')
    visit list_url(ui: 'react')

    within('#project-jump') do
      find('summary').click
      fill_in 'projects-quick-search', with: 'portfolio'
      assert_link other_project.name, href: project_path(other_project, jump: :issues)
    end

    within('#quick-search') {find_field('q').send_keys('recipe', :enter)}
    assert_current_path search_path(id: @project), ignore_query: true
    assert_field 'search-input', with: 'recipe'
  end

  test 'the React mobile menu offers the saved queries' do
    log_user('jsmith', 'jsmith')
    visit project_issues_path(@project, ui: 'react')
    original_size = page.current_window.size
    page.current_window.resize_to(500, 850)

    find('#header .mobile-toggle-button').click
    within('.flyout-menu') {click_link @query.name}
    assert_no_selector '.flyout-menu'
    assert_current_path list_url(ui: 'react')
    assert_rows @delta, @bravo
  ensure
    page.current_window.resize_to(*original_size) if original_size
  end

  test 'React applies filters and restores the filtered list through history and a copied URL' do
    log_user('jsmith', 'jsmith')
    visit list_url(ui: 'react')
    assert_rows @delta, @bravo
    page.execute_script('window.issueListDocument = document')

    click_button 'Filters'
    select 'Tracker', from: 'Add filter'
    select 'Bug', from: 'values_tracker_id_1'
    click_button 'Apply'
    assert_rows @delta, @alpha
    assert_select 'values_tracker_id_1', selected: 'Bug'
    assert_selector '.pagination .items', exact_text: '(1-2/4)'

    within('table.issues thead') {click_link 'Subject'}
    assert_rows @alpha, @charlie
    within('.pagination') {click_link '2'}
    assert_rows @delta, @echo
    assert page.evaluate_script('window.issueListDocument === document')
    filtered_url = page.current_url

    within("#issue-#{@delta.id}") {click_link @delta.subject}
    assert_current_path issue_path(@delta)
    page.go_back
    assert_current_path filtered_url, url: true
    assert_rows @delta, @echo
    assert_columns
    assert_select 'values_tracker_id_1', selected: 'Bug'
    assert_selector 'th.subject a.sort.asc'

    Capybara.using_session(:react_filter_bookmark) do
      log_user('jsmith', 'jsmith')
      visit filtered_url
      assert_rows @delta, @echo
      assert_columns
      assert_select 'values_tracker_id_1', selected: 'Bug'
      visit project_issues_path(@project, ui: 'react')
      assert_rows @alpha, @charlie
      assert_select 'values_tracker_id_1', selected: 'Bug'
      within('#query_form') {click_link 'Clear'}
      assert_current_path project_issues_path(@project, set_filter: 1, sort: '', ui: 'react')
      assert_no_field 'values_tracker_id_1'
    end
  end

  test 'React loads filter choices and submits a date range' do
    @delta.reload.update!(assigned_to: @manager, start_date: '2020-01-15')
    log_user('jsmith', 'jsmith')
    visit list_url(ui: 'react')
    click_button 'Filters'

    select 'Assignee', from: 'Add filter'
    assert_select 'values_assigned_to_id_1', with_options: [@manager.name]
    within('#tr_assigned_to_id') {click_button 'Select multiple values'}
    assert_selector 'select#values_assigned_to_id_1[multiple]'
    select @manager.name, from: 'values_assigned_to_id_1'
    select 'Start date', from: 'Add filter'
    select 'between', from: 'operators_start_date'
    set_date_field 'values_start_date_1', '2020-01-01'
    set_date_field 'values_start_date_2', '2020-01-31'
    click_button 'Apply'

    assert_rows @delta
    assert_field 'values_start_date_1', with: '2020-01-01'
    assert_field 'values_start_date_2', with: '2020-01-31'
    select 'in the next', from: 'operators_start_date'
    assert_no_field 'values_start_date_1'
    fill_in 'values_start_date', with: 'invalid'
    click_button 'Apply'
    assert_selector '#errorExplanation', text: 'Start date is invalid'
    uncheck 'cb_start_date'
    assert_no_field 'values_start_date'
    click_button 'Apply'
    assert_rows @delta
    assert_no_field 'cb_start_date'
  end

  test 'React collapses one issue group or all groups together' do
    @delta.reload.update!(description: 'Description inside the Bug group')
    log_user('jsmith', 'jsmith')
    visit project_issues_path(
      @project, ui: 'react', set_filter: 1, per_page: 25,
      subject: '~Migration list', c: %w[id subject tracker description], group_by: 'tracker'
    )
    assert_selector 'table.issues tbody tr[id^="issue-"]', count: 5
    assert_selector 'td.block_column', text: 'Description inside the Bug group'
    page.execute_script('window.issueListDocument = document')
    bug_group = find('tr.group', text: 'Bug')
    feature_group = find('tr.group', text: 'Feature request')

    within(bug_group) {find('button.expander').click}
    assert_no_selector "#issue-#{@delta.id}"
    assert_no_selector 'td.block_column', text: 'Description inside the Bug group'
    assert_selector "#issue-#{@bravo.id}"

    within(feature_group) {click_button 'Collapse all'}
    assert_no_selector 'table.issues tbody tr[id^="issue-"]'
    within(bug_group) {click_button 'Expand all'}
    assert_selector 'table.issues tbody tr[id^="issue-"]', count: 5
    assert_selector 'td.block_column', text: 'Description inside the Bug group'
    assert page.evaluate_script('window.issueListDocument === document')
  end

  test 'React options apply column order, grouping, blocks and totals and can be saved as a query' do
    @delta.reload.update!(description: 'A visible description block', estimated_hours: 4)
    log_user('jsmith', 'jsmith')
    visit list_url(ui: 'react')
    click_button 'Options'

    within('#options') do
      select 'Status', from: 'Available Columns'
      click_button 'Add'
      select 'Status', from: 'Selected Columns'
      click_button 'Move to top'
      unselect 'Status', from: 'Selected Columns'
      select 'Tracker', from: 'Selected Columns'
      click_button 'Remove'
      select 'Tracker', from: 'Group results by'
      check 'Description'
      check 'Estimated time'
    end
    click_button 'Apply'

    assert_selector 'table.issues thead th.status'
    assert_equal ['#', 'Status', 'Subject'], all('table.issues thead th').map(&:text)
    assert_selector 'tr.group .name', text: 'Bug'
    assert_selector 'td.block_column', text: 'A visible description block'
    assert_selector '.query-totals .total-for-estimated-hours', text: 'Estimated time:'

    click_button 'Options'
    assert_select 'Group results by', selected: 'Tracker'
    assert_field 'Description', checked: true
    assert_field 'Estimated time', checked: true
    click_button 'Save custom query'
    assert_current_path new_project_query_path(@project), ignore_query: true
    fill_in 'query_name', with: 'React query options'
    click_button 'Save'
    assert_text 'React query options'
    saved = IssueQuery.find_by!(name: 'React query options')
    assert_equal [:id, :status, :subject], saved.inline_columns.map(&:name)
    assert_equal [:description], saved.block_columns.map(&:name)
    assert_equal 'tracker', saved.group_by
    assert_equal [:estimated_hours], saved.totalable_names

    click_link 'Try React list'
    assert_link 'Edit custom query', href: edit_query_path(saved)
    accept_confirm {click_button 'Delete custom query'}
    assert_current_path project_issues_path(@project, set_filter: 1)
    assert_not IssueQuery.exists?(saved.id)
  end

  private

  def set_date_field(id, date)
    page.execute_script(<<~JS, find_field(id), date)
      arguments[0].valueAsDate = new Date(arguments[1]);
      arguments[0].dispatchEvent(new Event('input', { bubbles: true }));
    JS
  end

  def list_issue(name, tracker, private_issue: false)
    Issue.create!(
      project: @project, tracker: tracker, author: @manager,
      subject: "Migration list #{name}", is_private: private_issue
    )
  end

  def list_url(**)
    project_issues_path(@project, query_id: @query.id, **)
  end

  def assert_columns
    assert_equal ['#', 'Subject', 'Tracker'], all('table.issues thead th:not(.checkbox, .buttons)').map(&:text)
  end

  def assert_rows(*issues)
    assert_selector 'table.issues tbody tr[id^="issue-"]', count: issues.size
    issues.each_with_index do |issue, index|
      assert_selector "table.issues tbody tr#issue-#{issue.id}:nth-child(#{index + 1})"
    end
  end
end
