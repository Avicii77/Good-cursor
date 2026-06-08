const CODE_HOSTS = new Set([
  'github.com', 'stackoverflow.com', 'developer.mozilla.org',
  'docs.python.org', 'docs.rs', 'pkg.go.dev', 'npmjs.com',
  'cppreference.com', 'devdocs.io', 'jsr.io', 'crates.io',
  'learn.microsoft.com', 'developer.apple.com', 'developer.android.com',
  'inflearn.com', 'udemy.com',
]);

const ACADEMIC_HOSTS = new Set([
  'arxiv.org', 'scholar.google.com', 'pubmed.ncbi.nlm.nih.gov',
  'semanticscholar.org', 'dbpia.co.kr', 'riss.kr', 'kci.go.kr',
  'jstor.org', 'sciencedirect.com', 'ieeexplore.ieee.org',
  'springer.com', 'nature.com', 'science.org', 'cell.com',
]);

const FINANCE_HOSTS = new Set([
  'investing.com', 'bloomberg.com', 'wsj.com', 'ft.com',
  'marketwatch.com', 'cnbc.com', 'coindesk.com', 'morningstar.com',
  'seekingalpha.com', 'finance.yahoo.com',
  'hankyung.com', 'mk.co.kr', 'edaily.co.kr', 'mt.co.kr',
  'sedaily.com', 'fnnews.com', 'wowtv.co.kr',
]);

const NEWS_HOSTS = new Set([
  'naver.com', 'daum.net', 'nytimes.com', 'bbc.com', 'bbc.co.uk',
  'theguardian.com', 'reuters.com', 'ap.org',
  'chosun.com', 'joins.com', 'hani.co.kr',
  'yonhapnews.co.kr', 'yna.co.kr',
]);

const DOC_HOSTS = new Set([
  'notion.so', 'docs.google.com', 'confluence.atlassian.com',
  'gitbook.io', 'readme.io',
]);

export function inferDomain(hostname) {
  if (!hostname) return 'general';
  const h = hostname.replace(/^www\./, '');
  if (CODE_HOSTS.has(h)) return 'code';
  if (ACADEMIC_HOSTS.has(h)) return 'academic';
  if (FINANCE_HOSTS.has(h)) return 'finance';
  if (NEWS_HOSTS.has(h)) return 'news';
  if ([...DOC_HOSTS].some(d => h.includes(d))) return 'doc';
  if (h === 'namu.wiki' || h.includes('wikipedia.org')) return 'wiki';
  return 'general';
}
