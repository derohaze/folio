import type { DocumentProject } from '../templates/report';
import type { FolderItem } from '../ui/WorkspaceSidebar';

// Stable IDs make the initial workspace setup safe to resume after an interrupted save.
export const referenceFolderId = 'ply-knowledge';
export function workspaceExamples(): {folders: FolderItem[]; projects: DocumentProject[]} {
  const folders: FolderItem[] = [
    {id:referenceFolderId, name:'General Knowledge', parentId:null, kind:'project'},
    {id:'ply-onboarding', name:'Onboarding', parentId:referenceFolderId, kind:'folder'},
    {id:'ply-onboarding-1', name:'Subfolder 1', parentId:'ply-onboarding', kind:'folder'},
    {id:'ply-onboarding-2', name:'Subfolder 2', parentId:'ply-onboarding', kind:'folder'},
    {id:'ply-integrations', name:'Integrations', parentId:referenceFolderId, kind:'folder'},
    {id:'ply-documents', name:'Documents', parentId:referenceFolderId, kind:'folder'},
    {id:'ply-onboarding-design', name:'Onboarding Design', parentId:null, kind:'project'},
    {id:'ply-team-interviews', name:'Team Interviews', parentId:null, kind:'project'},
  ];
  const documents: [string, string, string, string][] = [
    [referenceFolderId, 'Workspace Guide', 'Knowledge', 'Use this workspace to organize guides, integration notes and team documents.'],
    [referenceFolderId, 'Product Roadmap', 'Planning', 'Track upcoming priorities, milestones and the owners responsible for delivery.'],
    ['ply-onboarding', 'Onboarding Guide', 'Onboarding', 'Welcome new teammates and guide them through their first week.'],
    ['ply-onboarding', 'First Week Checklist', 'Onboarding', 'Confirm account access, introduce the team and schedule the first check-in.'],
    ['ply-onboarding', 'Welcome Notes', 'Onboarding', 'Share the team’s working agreements and useful links with new starters.'],
    ['ply-onboarding-1', 'Account Setup', 'Onboarding', 'Create the required accounts and verify that each service is accessible.'],
    ['ply-onboarding-1', 'Access Requests', 'Onboarding', 'Record access requests, the approver and the current status.'],
    ['ply-onboarding-1', 'Security Basics', 'Onboarding', 'Review password management, multifactor authentication and device security.'],
    ['ply-onboarding-1', 'Equipment Checklist', 'Onboarding', 'Confirm the laptop, charger and required peripherals are ready.'],
    ['ply-onboarding-1', 'Tool Setup', 'Onboarding', 'Install the development tools and check the local environment.'],
    ['ply-onboarding-2', 'Team Directory', 'Onboarding', 'List team contacts and the areas each person supports.'],
    ['ply-onboarding-2', 'Meeting Schedule', 'Onboarding', 'Collect recurring meetings and explain the purpose of each one.'],
    ['ply-onboarding-2', 'Working Agreements', 'Onboarding', 'Document communication expectations and review them with the team.'],
    ['ply-onboarding-2', 'Product Overview', 'Onboarding', 'Introduce the product, its audience and the main workflows.'],
    ['ply-onboarding-2', 'Customer Journey', 'Onboarding', 'Map the steps customers take from discovery to daily use.'],
    ['ply-onboarding-2', 'Release Process', 'Onboarding', 'Describe the checks and approvals required before a release.'],
    ['ply-onboarding-2', 'Support Workflow', 'Onboarding', 'Explain how incoming requests are triaged and assigned.'],
    ['ply-onboarding-2', 'Design Principles', 'Onboarding', 'Record the principles used to evaluate interface decisions.'],
    ['ply-onboarding-2', 'Engineering Practices', 'Onboarding', 'Summarize review, testing and deployment practices.'],
    ['ply-onboarding-2', 'Week Two Check-in', 'Onboarding', 'Capture questions and agree on next steps after the first week.'],
    ['ply-integrations', 'Integration Checklist', 'Integrations', 'Verify credentials, permissions and the connection status for each service.'],
    ['ply-integrations', 'Drive Connection', 'Integrations', 'Document the shared folders and access settings for the drive integration.'],
    ['ply-integrations', 'Notion Connection', 'Integrations', 'List the spaces used for documentation and their owners.'],
    ['ply-integrations', 'Webhook Events', 'Integrations', 'Track supported events and the systems that receive them.'],
    ['ply-integrations', 'Connection Troubleshooting', 'Integrations', 'Record common connection errors and the steps to resolve them.'],
    ['ply-documents', 'Team Handbook', 'Knowledge', 'Collect policies and practices that teammates refer to regularly.'],
    ['ply-documents', 'Project Brief', 'Planning', 'Define the problem, scope and expected deliverables for a project.'],
    ['ply-documents', 'Meeting Notes', 'Knowledge', 'Capture decisions, open questions and follow-up actions.'],
    ['ply-documents', 'Decision Log', 'Knowledge', 'Record decisions with their date, owner and supporting context.'],
    ['ply-documents', 'Release Notes', 'Knowledge', 'Summarize changes and known issues for each release.'],
    ['ply-documents', 'Research Summary', 'Knowledge', 'Collect findings, evidence and recommended next steps.'],
    ['ply-documents', 'Quality Checklist', 'Knowledge', 'Review functional checks and sign-off before publishing.'],
    ['ply-documents', 'Planning Notes', 'Planning', 'Outline priorities and dependencies for the next planning cycle.'],
    ['ply-documents', 'Delivery Schedule', 'Planning', 'Track milestones, dates and the people responsible.'],
    ['ply-documents', 'Project Retrospective', 'Knowledge', 'Review outcomes and record improvements for the next project.'],
    ['ply-onboarding-design', 'Onboarding Concepts', 'Planning', 'Explore the flow and key screens for the onboarding experience.'],
    ['ply-team-interviews', 'Interview Guide', 'Research', 'Prepare questions and record observations from team interviews.'],
  ];
  const now = Date.now();
  const projects: DocumentProject[] = documents.map(([folderId, title, tag, body], i) => ({
    id:'ply-reference-document-' + i, title, folderId, template:'plain', tags:[tag],
    updatedAt:now - (i + 1) * 3600000,
    content:'<h1>' + title + '</h1><p>' + body + '</p>' +
      (title === 'Onboarding Guide'
        ? '<h2>First week</h2><table><tbody><tr><th><p>Task</p></th><th><p>Owner</p></th><th><p>Status</p></th></tr><tr><td><p>Set up accounts</p></td><td><p>IT team</p></td><td><p>Ready</p></td></tr><tr><td><p>Meet the team</p></td><td><p>Team lead</p></td><td><p>Scheduled</p></td></tr></tbody></table>'
        : '<h2>Notes</h2><p>Add details and next steps here.</p>'),
  }));
  return {folders: folders.map((f, sortOrder) => ({...f, sortOrder})), projects};
}
