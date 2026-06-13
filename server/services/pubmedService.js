import axios from 'axios';
import Bottleneck from 'bottleneck';
import { parseStringPromise } from 'xml2js';
import { paperCache } from './paperCache.js';
import { formatQueryResultMessage } from '../utils/activityLog.js';

const NCBI_BASE = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils';
const API_KEY = process.env.PUBMED_API_KEY;
const NCBI_TOOL = 'TriNetX-Research-App';
const NCBI_EMAIL = process.env.NCBI_EMAIL || 'research@ucr.edu';

const limiter = new Bottleneck({ maxConcurrent: 3, minTime: 110 });

function isBalancedWrap(s) {
  if (!s.startsWith('(') || !s.endsWith(')')) return false;
  let depth = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '(') depth++;
    else if (s[i] === ')') {
      depth--;
      if (depth === 0 && i < s.length - 1) return false;
    }
  }
  return depth === 0;
}

function stripOuterParens(s) {
  let text = s.trim();
  while (text.startsWith('(') && text.endsWith(')') && isBalancedWrap(text)) {
    text = text.slice(1, -1).trim();
  }
  return text;
}

function splitAtDepth0(text, separator) {
  const parts = [];
  let depth = 0;
  let current = '';
  const sepLen = separator.length;

  for (let i = 0; i < text.length; i++) {
    if (text[i] === '(') depth++;
    else if (text[i] === ')') depth--;
    else if (depth === 0 && text.slice(i, i + sepLen) === separator) {
      if (current.trim()) parts.push(current.trim());
      current = '';
      i += sepLen - 1;
      continue;
    }
    current += text[i];
  }

  if (current.trim()) parts.push(current.trim());
  return parts;
}

function splitAndClauses(term) {
  return splitAtDepth0(String(term || '').trim(), ' AND ');
}

function splitOrTerms(clause) {
  return splitAtDepth0(stripOuterParens(clause), ' OR ');
}

function logPubMedQuery(query, { pmidCount = null, error = null } = {}) {
  const prefix = '[pubmed]';
  const label = query.label || 'unknown';
  const retmax = query.retmax ?? 50;
  const sort = query.sort ?? 'relevance';
  const term = String(query.term || '').trim();
  const clauses = splitAndClauses(term);

  console.log(`${prefix} ╭─ Query: ${label}`);
  console.log(`${prefix} │  retmax: ${retmax}  ·  sort: ${sort}`);

  if (error) {
    console.log(`${prefix} │  status: FAILED — ${error}`);
  } else if (pmidCount !== null) {
    console.log(`${prefix} │  result: ${pmidCount} PMIDs`);
  }

  console.log(`${prefix} │  clauses (${clauses.length}):`);
  clauses.forEach((clause, idx) => {
    const orTerms = splitOrTerms(clause);
    if (orTerms.length <= 1) {
      console.log(`${prefix} │    [${idx + 1}] ${orTerms[0] || clause}`);
    } else {
      console.log(`${prefix} │    [${idx + 1}] ${orTerms.length} terms (OR):`);
      for (const t of orTerms) {
        console.log(`${prefix} │         · ${t}`);
      }
    }
    if (idx < clauses.length - 1) {
      console.log(`${prefix} │         AND`);
    }
  });

  console.log(`${prefix} │  api term (copy-paste):`);
  console.log(`${prefix} │    ${term}`);
  console.log(`${prefix} ╰─`);
}

function hasApiKey() {
  return Boolean(API_KEY?.trim());
}

async function withRetry(fn, maxRetries = 3) {
  let lastError;
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const status = err?.response?.status;
      if (status === 429 || status >= 500) {
        const delay = 2000 * Math.pow(2, attempt);
        await new Promise((r) => setTimeout(r, delay));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

export function mergePapersByPmid(cachedHits, fetched) {
  const byPmid = new Map();
  for (const paper of [...cachedHits, ...fetched]) {
    if (paper?.pmid) {
      byPmid.set(String(paper.pmid), paper);
    }
  }
  return Array.from(byPmid.values());
}

export async function fetchPapersForPmids(pmids) {
  if (!pmids.length) return [];

  const limited = pmids.slice(0, 300);

  try {
    const { WebEnv, query_key } = await limiter.schedule(() =>
      withRetry(() => epost(limited.join(',')))
    );
    return await fetchBatch(WebEnv, query_key, limited.length);
  } catch (err) {
    console.warn(`[pubmed] EPost failed, falling back to direct EFetch: ${err.message}`);
    return await efetchByPmids(limited);
  }
}

export async function runESearchPipeline(queries, { onActivity } = {}) {
  if (!hasApiKey()) {
    throw new Error('PUBMED_API_KEY is not configured');
  }

  const emit =
    typeof onActivity === 'function'
      ? (message) => onActivity({ message, source: 'pubmed' })
      : null;

  const allPMIDs = new Set();
  // Track which query labels each PMID appeared in (for cross-query frequency scoring)
  const pmidQueryCount = {};
  // Per-query result stats for pre-synthesis saturation signal
  const queryResults = [];
  const total = queries.length;

  for (let i = 0; i < queries.length; i++) {
    const query = queries[i];
    emit?.(`Query ${i + 1}/${total}: ${formatQueryResultMessage(query, 0).split(' — ')[0]}…`);

    try {
      const pmids = await limiter.schedule(() =>
        withRetry(() => esearch(query.term, query.retmax, query.sort, query.mindate, query.datetype))
      );
      pmids.forEach((id) => {
        allPMIDs.add(id);
        pmidQueryCount[id] = (pmidQueryCount[id] || 0) + 1;
      });
      logPubMedQuery(query, { pmidCount: pmids.length });
      emit?.(formatQueryResultMessage(query, pmids.length));
      queryResults.push({
        label: query.label,
        retmax: query.retmax,
        pmidCount: pmids.length,
        atCap: pmids.length >= query.retmax
      });
    } catch (err) {
      logPubMedQuery(query, { error: err.message });
      emit?.(formatQueryResultMessage(query, 0, { error: err.message }));
      queryResults.push({ label: query.label, retmax: query.retmax, pmidCount: 0, atCap: false });
    }
  }

  if (allPMIDs.size === 0) {
    emit?.('No papers matched any query');
    return { papers: [], cacheHits: 0, cacheMisses: 0, efetchCount: 0, queryResults, pmidQueryCount };
  }

  emit?.(`Fetching abstracts for ${allPMIDs.size} unique papers…`);

  const idList = Array.from(allPMIDs);
  const { hits, misses } = paperCache.partition(idList);
  const fetched = await fetchPapersForPmids(misses);
  const papers = mergePapersByPmid(hits, fetched);

  console.log(
    `[pubmed] PMID cache: ${hits.length} hits, ${misses.length} misses, ${fetched.length} newly fetched`
  );

  emit?.(
    `Loaded ${papers.length} papers (${hits.length} cached, ${fetched.length} fetched from PubMed)`
  );

  return {
    papers,
    cacheHits: hits.length,
    cacheMisses: misses.length,
    efetchCount: fetched.length,
    queryResults,
    pmidQueryCount
  };
}

async function esearch(term, retmax = 50, sort = 'relevance', mindate = null, datetype = null) {
  const params = {
    db: 'pubmed',
    term,
    retmax,
    sort,
    retmode: 'json',
    api_key: API_KEY,
    tool: NCBI_TOOL,
    email: NCBI_EMAIL
  };
  if (mindate) {
    params.mindate = mindate;
    params.datetype = datetype || 'pdat';
  }

  const response = await axios.get(`${NCBI_BASE}/esearch.fcgi`, {
    params,
    timeout: 10000
  });

  return response.data?.esearchresult?.idlist || [];
}

async function epost(idList) {
  const response = await axios.post(
    `${NCBI_BASE}/epost.fcgi`,
    new URLSearchParams({ db: 'pubmed', id: idList, api_key: API_KEY }).toString(),
    { headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, timeout: 10000 }
  );

  const xml = await parseStringPromise(response.data);
  const result = xml?.ePostResult;

  if (!result?.QueryKey || !result?.WebEnv) {
    throw new Error('EPost did not return WebEnv or QueryKey');
  }

  return {
    WebEnv: result.WebEnv[0],
    query_key: result.QueryKey[0]
  };
}

async function fetchBatch(WebEnv, query_key, totalCount) {
  const batchSize = 100;
  const maxFetch = Math.min(totalCount, 300);
  const numBatches = Math.ceil(maxFetch / batchSize);
  const allPapers = [];

  for (let i = 0; i < numBatches; i++) {
    const response = await limiter.schedule(() =>
      withRetry(() =>
        axios.get(`${NCBI_BASE}/efetch.fcgi`, {
          params: {
            db: 'pubmed',
            query_key,
            WebEnv,
            rettype: 'abstract',
            retmode: 'xml',
            retmax: batchSize,
            retstart: i * batchSize,
            api_key: API_KEY,
            tool: NCBI_TOOL,
            email: NCBI_EMAIL
          },
          timeout: 20000
        })
      )
    );

    const parsed = await parsePubMedXML(response.data);
    allPapers.push(...parsed);
    console.log(`[pubmed] Batch ${i + 1}/${numBatches}: ${parsed.length} articles parsed`);
  }

  return allPapers;
}

async function efetchByPmids(pmids) {
  const batchSize = 100;
  const maxFetch = Math.min(pmids.length, 300);
  const allPapers = [];

  for (let i = 0; i < maxFetch; i += batchSize) {
    const batch = pmids.slice(i, i + batchSize);
    try {
      const response = await limiter.schedule(() =>
        withRetry(() =>
          axios.get(`${NCBI_BASE}/efetch.fcgi`, {
            params: {
              db: 'pubmed',
              id: batch.join(','),
              rettype: 'abstract',
              retmode: 'xml',
              api_key: API_KEY,
              tool: NCBI_TOOL,
              email: NCBI_EMAIL
            },
            timeout: 20000
          })
        )
      );
      const parsed = await parsePubMedXML(response.data);
      allPapers.push(...parsed);
    } catch (err) {
      console.warn(`[pubmed] Direct EFetch batch failed: ${err.message}`);
    }
  }

  return allPapers;
}

async function parsePubMedXML(xmlString) {
  const parsed = await parseStringPromise(xmlString, { explicitArray: true });
  const articles = parsed?.PubmedArticleSet?.PubmedArticle || [];

  return articles
    .map((article) => {
      try {
        const citation = article.MedlineCitation?.[0];
        const art = citation?.Article?.[0];
        const pubData = article.PubmedData?.[0];

        const pmid = citation?.PMID?.[0]?._ || citation?.PMID?.[0] || null;

        const title = (art?.ArticleTitle?.[0]?._ || art?.ArticleTitle?.[0] || '')
          .replace(/\.$/, '')
          .trim();

        const abstractTexts = art?.Abstract?.[0]?.AbstractText || [];
        const abstract = abstractTexts
          .map((t) => {
            if (typeof t === 'string') return t;
            const label = t?.$?.Label;
            const text = t?._ || '';
            return label ? `${label}: ${text}` : text;
          })
          .join(' ')
          .replace(/<[^>]+>/g, '')
          .trim();

        const authorList = art?.AuthorList?.[0]?.Author || [];
        const authors =
          authorList
            .slice(0, 3)
            .map((a) => {
              if (a.CollectiveName) return a.CollectiveName[0];
              const last = a.LastName?.[0] || '';
              const fore = a.ForeName?.[0] || a.Initials?.[0] || '';
              return fore ? `${last} ${fore[0]}` : last;
            })
            .join(', ') + (authorList.length > 3 ? ' et al.' : '');

        const pubDate = art?.Journal?.[0]?.JournalIssue?.[0]?.PubDate?.[0];
        const year = parseInt(
          pubDate?.Year?.[0] ||
            pubDate?.MedlineDate?.[0]?.match(/\d{4}/)?.[0] ||
            new Date().getFullYear(),
          10
        );

        const journal = art?.Journal?.[0]?.Title?.[0] || '';

        const articleIds = pubData?.ArticleIdList?.[0]?.ArticleId || [];
        const doiEntry = articleIds.find((id) => id?.$?.IdType === 'doi');
        const pmcEntry = articleIds.find((id) => id?.$?.IdType === 'pmc');
        const elocList = art?.ELocationID || [];
        const elocDoi = elocList.find((id) => id?.$?.EIdType === 'doi');

        let doi = doiEntry?._ || doiEntry || null;
        if (!doi && elocDoi) {
          doi = elocDoi._ || elocDoi || null;
        }

        const pmcid = pmcEntry?._ || pmcEntry || null;

        const meshList = citation?.MeshHeadingList?.[0]?.MeshHeading || [];
        const meshTerms = meshList
          .map((m) => {
            const desc = m.DescriptorName?.[0];
            return typeof desc === 'string' ? desc : desc?._ || '';
          })
          .filter(Boolean);

        if (!abstract || !pmid) return null;

        return {
          pmid: String(pmid),
          doi: doi ? String(doi) : null,
          pmcid: pmcid ? String(pmcid) : null,
          title,
          abstract,
          authors,
          year,
          journal,
          meshTerms,
          source: 'pubmed',
          url: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`
        };
      } catch (e) {
        console.warn('[pubmed] Failed to parse article:', e.message);
        return null;
      }
    })
    .filter(Boolean);
}
