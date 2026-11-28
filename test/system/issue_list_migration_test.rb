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

  private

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
