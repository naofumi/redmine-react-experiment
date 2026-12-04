# frozen_string_literal: true

require_relative '../application_system_test_case'

class StandaloneIssueListTest < ApplicationSystemTestCase
  setup do
    @project = Project.find(1)
    @project.enabled_module_names |= ['wiki']
    Role.find(1).add_permission!(:view_wiki_pages)
    Role.find(2).remove_permission!(:view_wiki_pages)
    @gamma = issue('Gamma')
    @alpha = issue('Alpha')
    @beta = issue('Beta', private_issue: true)
    @delta = issue('Delta')
    @query = IssueQuery.create!(
      name: 'Standalone saved list', user: User.find_by!(login: 'jsmith'),
      project: @project, visibility: Query::VISIBILITY_PUBLIC,
      filters: {'subject' => {operator: '~', values: ['Standalone fixture']}},
      column_names: [:id, :subject, :tracker], sort_criteria: [['id', 'asc']]
    )
    Setting.per_page_options = '2,25'
    Setting.rest_api_enabled = '0'
  end

  test 'saved columns, sorting and pagination agree with classic and survive browser navigation' do
    log_user('jsmith', 'jsmith')
    visit standalone_issue_list_path(@project)
    click_link @query.name
    assert_selector 'thead th', count: 3
    assert_rows @gamma, @alpha
    assert_link 'Wiki', href: project_wiki_path(@project)

    page.execute_script('window.standaloneIssueList = document')
    within('thead') {click_link 'Subject'}
    assert_rows @alpha, @beta
    assert_selector 'th.subject[aria-sort="ascending"]'
    within('nav[aria-label="Pagination"]') {click_link '2'}
    assert_rows @delta, @gamma
    assert page.evaluate_script('window.standaloneIssueList === document')
    preview_url = current_url

    click_link 'Back to classic list'
    assert_rows @delta, @gamma
    assert_selector 'thead th.subject'
    page.go_back
    assert_current_path preview_url, url: true
    assert_rows @delta, @gamma
    visit preview_url
    assert_rows @delta, @gamma
  end

  test 'the preview respects restricted issue and wiki visibility' do
    log_user('dlopper', 'foo')
    visit standalone_issue_list_path(@project, query_id: @query.id, sort: 'subject:asc')
    assert_rows @alpha, @delta
    assert_no_link 'Wiki'
    within('nav[aria-label="Pagination"]') {click_link '2'}
    assert_rows @gamma
    assert_no_selector "#issue-#{@beta.id}"
    click_link 'Back to classic list'
    assert_rows @gamma
  end

  test 'groups, whole-query totals and rich text match the corresponding classic page' do
    prepare_grouped_query
    log_user('jsmith', 'jsmith')
    visit standalone_issue_list_path(@project, query_id: @query.id)
    assert_rows @alpha, @beta
    assert_selector '.query-totals', text: '10:30'
    assert_selector 'tr.group', text: '6:30'
    assert_selector 'tr.group .count', exact_text: '3'
    within('tr.standalone-list-description') do
      assert_selector 'strong', text: 'See also'
      assert_link "##{@beta.id}", href: issue_path(@beta)
      assert_selector 'code', exact_text: "##{@beta.id}"
      assert_no_selector 'code a'
    end

    within('nav[aria-label="Pagination"]') {click_link '2'}
    assert_rows @gamma, @delta
    assert_selector 'tr.group', text: 'Feature request'
    assert_selector '.query-totals', text: '10:30'
    page.go_back
    assert_rows @alpha, @beta
    click_link 'Back to classic list'
    assert_rows @alpha, @beta
    assert_selector '.query-totals', text: '10:30'
    assert_selector 'tr.group', text: '6:30'
    assert_link "##{@beta.id}", href: issue_path(@beta)
  end

  test 'restricted totals and description links follow the viewer’s issue permissions' do
    prepare_grouped_query
    log_user('dlopper', 'foo')
    visit standalone_issue_list_path(@project, query_id: @query.id)
    assert_rows @alpha, @gamma
    assert_selector '.query-totals', text: '8:30'
    assert_selector 'tr.group .count', exact_text: '2'
    within('tr.standalone-list-description') do
      assert_text "##{@beta.id}"
      assert_no_link href: issue_path(@beta)
    end
    click_link 'Back to classic list'
    assert_rows @alpha, @gamma
    assert_selector '.query-totals', text: '8:30'
  end

  private

  def prepare_grouped_query
    Setting.text_formatting = 'common_mark'
    @alpha.update!(estimated_hours: 1.5, description: "**See also** ##{@beta.id} and `##{@beta.id}`.")
    @beta.update!(estimated_hours: 2)
    @gamma.update!(estimated_hours: 3)
    @delta.update!(estimated_hours: 4, tracker: Tracker.find(2))
    @query.update!(
      group_by: 'tracker', totalable_names: [:estimated_hours],
      column_names: [:id, :subject, :tracker, :description],
      sort_criteria: [['subject', 'asc']]
    )
  end

  def issue(name, private_issue: false)
    Issue.generate!(
      project: @project, tracker: Tracker.find(1), subject: "Standalone fixture #{name}",
      author: User.find_by!(login: 'jsmith'), is_private: private_issue
    )
  end

  def assert_rows(*issues)
    assert_selector 'table.issues tbody tr[id^="issue-"]', count: issues.length
    issues.each_with_index do |issue, index|
      assert_selector %(table.issues tbody tr:nth-child(#{index + 1} of tr[id^="issue-"])#issue-#{issue.id})
    end
  end
end
