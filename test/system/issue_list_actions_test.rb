# frozen_string_literal: true

require_relative '../application_system_test_case'

class IssueListActionsTest < ApplicationSystemTestCase
  test 'React selects a range and changes status for the remaining checked issues' do
    log_user('jsmith', 'jsmith')
    visit react_list

    find('table.issues thead input[type=checkbox]').click
    assert_selector 'table.issues tbody input:checked', minimum: 3
    find('table.issues thead input[type=checkbox]').click
    assert_no_selector 'table.issues tbody input:checked'

    find('#issue-1 td.tracker').click
    find('#issue-3 td.tracker').click(:shift)
    assert_selector 'tr.context-menu-selection', count: 3
    find('#issue-2 input[type=checkbox]').click
    find('#issue-1 td.tracker').right_click
    within('#context-menu') do
      click_button 'Status'
      click_button 'Closed'
    end

    assert_current_path react_list
    assert_selector '#flash_notice', text: 'Successful update.'
    assert_equal [5, 2, 5], Issue.where(id: [1, 2, 3]).order(:id).pluck(:status_id)
  end

  test 'bulk edit returns from the classic form to the React list' do
    log_user('jsmith', 'jsmith')
    visit react_list
    open_bulk_menu

    within('#context-menu') {click_link 'Bulk edit'}
    assert_current_path bulk_edit_issues_path, ignore_query: true
    select 'Assigned', from: 'issue_status_id'
    click_button 'Submit'

    assert_current_path react_list
    assert_selector '#flash_notice', text: 'Successful update.'
    assert_equal [2, 2], Issue.where(id: [1, 3]).order(:id).pluck(:status_id)
  end

  test 'React watches a selection and adds a watcher without leaving the list' do
    manager = User.find_by!(login: 'jsmith')
    developer = User.find_by!(login: 'dlopper')
    log_user('jsmith', 'jsmith')
    visit react_list
    open_bulk_menu
    page.execute_script('window.issueListDocument = document')

    within('#context-menu') do
      click_button 'Watch'
      assert_button 'Unwatch'
      assert Issue.find(1).watched_by?(manager)
      assert Issue.find(3).watched_by?(manager)
      click_button 'Watchers'
      click_button 'Add'
    end
    within('.issue-watchers-dialog') do
      fill_in 'Search for user:', with: 'Dave'
      check developer.name
      click_button 'Add'
    end

    assert_no_selector '.issue-watchers-dialog'
    assert Issue.find(1).watched_by?(developer)
    assert Issue.find(3).watched_by?(developer)
    assert page.evaluate_script('window.issueListDocument === document')
  end

  test 'React filters the list to the checked issues' do
    log_user('jsmith', 'jsmith')
    visit react_list
    open_bulk_menu
    page.execute_script('window.issueListDocument = document')

    within('#context-menu') {click_button 'Filter'}
    assert_selector 'table.issues tr[id^="issue-"]', count: 2
    assert_selector '#issue-1'
    assert_selector '#issue-3'
    assert page.evaluate_script('window.issueListDocument === document')
  end

  private

  def react_list
    project_issues_path('ecookbook', set_filter: 1, sort: 'id:asc', status_id: '*', ui: 'react')
  end

  def open_bulk_menu
    [1, 3].each {|id| find("#issue-#{id} input[type=checkbox]").click}
    within('#issue-3') {click_button 'Actions'}
  end
end
