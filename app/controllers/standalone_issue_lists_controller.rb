# frozen_string_literal: true

class StandaloneIssueListsController < ApplicationController
  include QueriesHelper
  helper :standalone_issue_lists

  before_action :find_project_by_project_id
  before_action :authorize_issue_list

  layout false

  def show
  end

  def settings
    expires_now
    params[:query_id] = IssueQuery.default(project: @project)&.id if params[:query_id].blank?
    query = retrieve_query(IssueQuery, false)
    render :json => {
      projectName: @project.name,
      capabilities: {
        wikiExists: @project.wiki&.persisted? == true,
        readWiki: User.current.allowed_to?(:view_wiki_pages, @project)
      },
      urls: {
        rows: standalone_issue_list_rows_path(@project),
        queries: standalone_issue_list_queries_path(@project),
        overview: project_path(@project),
        wiki: project_wiki_path(@project),
        classic: project_issues_path(@project),
        issueRoot: issues_path
      },
      query: {
        id: query.id,
        columns: query.inline_columns.map do |column|
          {key: column.name, label: column.caption, order: (column.default_order || 'asc' if column.sortable?)}
        end,
        sort: query.sort_criteria.to_a,
        showDescriptions: query.block_columns.any? {|column| column.name == :description},
        totals: query.valid? ? view_context.standalone_issue_totals(query.totals) : []
      },
      textFormat: Setting.text_formatting,
      timeSpanFormat: Setting.timespan_format,
      pageSize: [per_page_option, 100].min,
      labels: {
        issues: l(:label_issue_plural),
        queries: l(:label_query_plural),
        wiki: l(:label_wiki),
        overview: l(:label_overview),
        previous: l(:label_previous),
        next: l(:label_next),
        empty: l(:label_no_data),
        loading: l(:label_loading)
      }
    }
  rescue ActiveRecord::RecordNotFound
    head :not_found
  end

  private

  def authorize_issue_list
    authorize('issues', 'index')
  end
end
