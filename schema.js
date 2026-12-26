// Field definitions shared by the server (validation) and the app (forms). No private data here.
const t = (k, l, o = {}) => ({ k, l, type: 'text', ...o });
const a = (k, l, o = {}) => ({ k, l, type: 'area', ...o });
const n = (k, l, o = {}) => ({ k, l, type: 'number', ...o });
const d = (k, l, o = {}) => ({ k, l, type: 'date', ...o });
const u = (k, l, o = {}) => ({ k, l, type: 'url', ...o });
const s = (k, l, opts, o = {}) => ({ k, l, type: 'select', opts, ...o });

export const PLATFORMS = ['Facebook', 'Instagram', 'LinkedIn', 'TikTok', 'X', 'Other'];
export const STATUSES = ['Research', 'Planned', 'In development', 'Testing', 'Active', 'Paused', 'Completed', 'Archived'];
const VERIFY = ['UNCONFIRMED', 'LIKELY', 'CERTAIN'];
// Every intelligence item carries source, date, verification, confidence, relevance and action.
const intel = [
  u('source', 'Source link', { req: true }), d('collected', 'Collected on', { req: true }),
  s('verification', 'Verification', VERIFY), s('confidence', 'Confidence', ['Low', 'Medium', 'High']),
  a('relevance', 'Relevance to PixelProTech'), a('action', 'Recommended action')
];
const score = (k, l) => s(k, l, ['', '1', '2', '3', '4', '5']);

export const KINDS = {
  knowledge: { label: 'Knowledge item', fields: [t('title', 'Title', { req: true }), s('category', 'Category', ['Company', 'Product', 'Procedure', 'Business plan', 'Technical', 'Research', 'Project record', 'Other']), d('dated', 'Document date'), a('body', 'Content', { req: true, rows: 10 })] },
  project: { label: 'Project', fields: [t('title', 'Name', { req: true }), s('status', 'Status', STATUSES), a('description', 'Description'), a('objectives', 'Objectives'), t('stage', 'Development stage'), a('milestones', 'Milestones'), d('deadline', 'Deadline'), a('dependencies', 'Technical dependencies'), a('problems', 'Problems'), a('notes', 'Notes')] },
  task: { label: 'Task', fields: [t('title', 'Task', { req: true }), t('project', 'Project'), s('status', 'Status', ['Open', 'Doing', 'Blocked', 'Done']), d('due', 'Due'), a('notes', 'Notes')] },
  decision: { label: 'Decision', fields: [t('title', 'Decision title', { req: true }), d('date', 'Date', { req: true }), a('context', 'Context'), a('options', 'Options considered'), a('final', 'Final decision', { req: true }), a('reasoning', 'Reasoning'), a('expected', 'Expected outcome'), a('risks', 'Risks'), d('review', 'Review date'), a('actual', 'Actual result')] },
  competitor: { label: 'Competitor', fields: [t('title', 'Company name', { req: true }), u('website', 'Official website'), t('category', 'Market category'), a('services', 'Services'), a('pricing', 'Public pricing'), t('coverage', 'Geographic coverage'), a('positioning', 'Public positioning'), a('products', 'Products'), a('strengths', 'Observed strengths'), a('weaknesses', 'Observed weaknesses'), u('source', 'Evidence link', { req: true }), d('collected', 'Collected on', { req: true })] },
  claim: { label: 'Competitor update', fields: [t('title', 'What changed', { req: true }), t('competitor', 'Competitor', { req: true }), s('type', 'Type', ['New service', 'Pricing change', 'Product launch', 'Announcement', 'Marketing change', 'Market gap']), ...intel] },
  market: { label: 'Market signal', fields: [t('title', 'Signal', { req: true }), s('type', 'Type', ['Customer need', 'Customer complaint', 'Opportunity', 'Partnership', 'Industry change']), t('area', 'Area or segment'), a('detail', 'Detail'), ...intel] },
  tech: { label: 'Technology item', fields: [t('title', 'What changed', { req: true }), a('why', 'Why it matters'), s('maturity', 'Maturity', ['Experimental', 'Early', 'Stable', 'Mature']), t('cost', 'Cost'), a('use', 'Can PixelProTech use it?'), a('risk', 'Risks'), s('verdict', 'Verdict', ['Investigate', 'Watch', 'Ignore']), ...intel] },
  idea: { label: 'Product concept', fields: [t('title', 'Working name', { req: true }), s('status', 'Status', ['Draft', 'Saved', 'Approved', 'Rejected', 'Promoted']), a('problem', 'Problem solved', { req: true }), a('users', 'Target users'), a('demand', 'Evidence of demand'), a('alternatives', 'Existing alternatives'), a('difference', 'Differentiation'), a('core', 'Core functionality'), a('architecture', 'Technical architecture'), s('difficulty', 'Difficulty', ['Low', 'Medium', 'High']), t('costs', 'Running costs'), a('revenue', 'Revenue potential'), a('risks', 'Risks'), a('prototype', 'Prototype scope'), a('next', 'Recommended next action'), score('r_demand', 'Market demand (1-5)'), score('r_original', 'Originality (1-5)'), score('r_feasible', 'Feasibility (1-5)'), score('r_cost', 'Low development cost (1-5)'), score('r_commercial', 'Commercial potential (1-5)'), score('r_advantage', 'Competitive advantage (1-5)'), s('saturated', 'Generic or saturated?', ['Not checked', 'No', 'Yes'])] },
  metric: { label: 'Social snapshot', fields: [s('platform', 'Platform', PLATFORMS, { req: true }), d('date', 'Date', { req: true }), n('followers', 'Followers'), n('reach', 'Reach'), n('impressions', 'Impressions'), n('engagement', 'Engagements'), n('leads', 'Enquiries or leads'), a('activity', 'New activity'), a('alerts', 'Alerts')] },
  post: { label: 'Content draft', fields: [t('title', 'Title', { req: true }), s('platform', 'Platform', PLATFORMS), a('body', 'Post text', { req: true }), s('status', 'Status', ['Draft', 'Approved', 'Posted by director', 'Rejected']), d('date', 'Planned date'), a('results', 'Performance notes')] },
  finance: { label: 'Finance entry', fields: [d('date', 'Date', { req: true }), s('type', 'Type', ['Service income', 'Product income', 'Operating expense', 'Software subscription', 'Infrastructure cost']), t('title', 'Description', { req: true }), n('amount', 'Amount (R)', { req: true }), s('status', 'Status', ['Paid', 'Outstanding', 'Projection']), d('due', 'Invoice due date'), t('customer', 'Customer or supplier')] },
  source: { label: 'Source', fields: [t('title', 'Source name', { req: true }), u('url', 'Link', { req: true }), t('topic', 'Topic'), d('checked', 'Last checked'), a('notes', 'Notes')] }
};
