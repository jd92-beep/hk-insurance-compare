"""Reproducible corpus audit. Literal presence never certifies meaning or currentness.
Run: python scripts/audit_evidence.py --as-of 2026-09-06
Dependency: PyMuPDF 1.26.7 (audit-only, not shipped in the website).
"""
from __future__ import annotations
import argparse, hashlib, json, re, unicodedata
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path
from urllib.parse import unquote, urlsplit
import fitz

def normal(text):
    return re.sub(r'[\s\u00ad]+', '', unicodedata.normalize('NFKC', text or '')).lower()

def local_path(url, root):
    if not isinstance(url,str) or '\\' in url: return None
    parsed=urlsplit(url)
    path=unquote(parsed.path)
    if parsed.scheme or parsed.netloc or parsed.query: return None
    if not re.fullmatch(r'/docs/brochures/[^/\\]+\.pdf',path,re.I): return None
    if Path(path).name.startswith('.') or any(ord(c)<32 for c in path): return None
    resolved=(root/path.lstrip('/')).resolve()
    return resolved if resolved.is_relative_to((root/'docs/brochures').resolve()) else None

def literal_status(text,quote):
    t,q=normal(text),normal(quote)
    if len(q)<8:return 'no-quote'
    if not t:return 'no-text'
    count=t.count(q)
    return 'literal-match' if count==1 else 'ambiguous' if count>1 else 'not-found'

def audit_product(product, documents, texts):
    results=[];reused=defaultdict(set)
    for row in product.get('coverage',[]):
        if normal(row.get('quote')):reused[normal(row['quote'])].add(row.get('item',''))
    entries=[('coverage',i,r.get('source_url',''),r.get('page'),r.get('quote',''),r.get('item','')) for i,r in enumerate(product.get('coverage',[]))]
    entries += [('citation',i,r.get('url',''),r.get('page'),r.get('quote',''),r.get('claim_summary','')) for i,r in enumerate(product.get('citations',[]))]
    for kind,index,url,page,quote,item in entries:
        url=url or '';base=url.split('#')[0];doc=documents.get(base)
        flags=[]
        if not url:status='missing-source'
        elif not url.startswith('/'):status='external-only'
        elif not doc:status='missing-mirror'
        elif doc.get('error'):status='unreadable-pdf'
        else:
            if page is None:
                match=re.search(r'(?:^|[&#])page=(\d+)',url.split('#',1)[-1] if '#' in url else '')
                page=int(match[1]) if match else None
            if not isinstance(page,int) or isinstance(page,bool) or page<1 or page>doc['pages']:status='invalid-or-missing-page'
            else:status=literal_status(texts[base][page-1],quote)
        if kind=='coverage' and len(reused.get(normal(quote),set()))>1:flags.append('quote-reused-for-different-benefits')
        results.append({'kind':kind,'index':index,'item':item,'source':url,'page':page,'status':status,'flags':flags})
    counts=Counter(r['status'] for r in results)
    return {'id':product['id'],'category':product['category'],'name':product.get('product_name_zh',product['id']),
        'latest_content_status':'unverified','semantic_claim_status':'requires-human-review',
        'source_candidates':[u for u in product.get('source_urls',[]) if isinstance(u,str) and u.startswith('https://')],
        'counts':dict(counts),'reused_quote_claims':sum(bool(r['flags']) for r in results),
        'next_action':'核對官方現行產品／計劃級別、文件版次與生效日期；重新映射逐條保障，不以下載日或文字命中冒認核實。',
        'entries':results}

def https_url(value):
    if not isinstance(value, str) or not value or '\\' in value or any(ord(char) < 33 for char in value):
        return False
    try:
        parsed = urlsplit(value)
        return bool(parsed.scheme == 'https' and parsed.hostname and parsed.username is None and parsed.password is None)
    except ValueError:
        return False

def pdf_version_evidence(root, as_of):
    path = root / 'docs/review/pdf-version-evidence.json'
    if not path.is_file():
        return {}
    evidence = json.loads(path.read_text())
    if not isinstance(evidence, dict):
        raise ValueError('PDF version evidence must be keyed by mirror path')
    for mirror, record in evidence.items():
        if local_path(mirror, root / 'public') is None or '#' in mirror or not isinstance(record, dict):
            raise ValueError(f'{mirror}: expected a local mirror and review record')
        status = record.get('status')
        if status not in ('matches-current-official-link', 'historical-product-withdrawn'):
            raise ValueError(f'{mirror}: invalid reviewed version status')
        checked_at = record.get('checked_at')
        try:
            checked_date = date.fromisoformat(checked_at)
        except (TypeError, ValueError):
            raise ValueError(f'{mirror}: invalid review date') from None
        if checked_date.isoformat() != checked_at or checked_at > as_of:
            raise ValueError(f'{mirror}: review date must be ISO and within the audit date')
        scope, digest = record.get('scope'), record.get('sha256')
        if not isinstance(scope, str) or not scope.strip() or not isinstance(digest, str) or not re.fullmatch('[0-9a-f]{64}', digest):
            raise ValueError(f'{mirror}: review scope and SHA-256 are required')
        source, document = record.get('source_url'), record.get('document_url')
        urls = (source, document)
        required = document if status == 'matches-current-official-link' else source
        if not https_url(required) or any(value != '' and not https_url(value) for value in urls):
            raise ValueError(f'{mirror}: missing or malformed HTTPS version evidence')
    return evidence

def build(root,as_of):
    if date.fromisoformat(as_of).isoformat() != as_of:
        raise ValueError('Audit date must use YYYY-MM-DD')
    raw=(root/'public/data/insurance-data.json').read_bytes();data=json.loads(raw)
    documents={};texts={}
    version_evidence = pdf_version_evidence(root, as_of)
    for path in sorted((root/'public/docs/brochures').glob('*.pdf')):
        key='/'+str(path.relative_to(root/'public'))
        item={'path':key,'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'bytes':path.stat().st_size,'latest_version_status':'unverified'}
        try:
            with fitz.open(path) as pdf:
                item['pages']=len(pdf);item['pdf_metadata_date']=(pdf.metadata or {}).get('modDate','')
                texts[key]=[page.get_text() for page in pdf]
                item['text_pages']=sum(bool(normal(t)) for t in texts[key])
        except Exception as error:item['error']=type(error).__name__
        reviewed = version_evidence.pop(key, None)
        if reviewed:
            if item.get('error') or reviewed['sha256'] != item['sha256']:
                raise ValueError(f'{key}: refresh or remove version evidence for the changed mirror')
            item['latest_version_status'] = reviewed['status']
            item['version_evidence'] = {k: reviewed[k] for k in ('source_url', 'document_url', 'scope', 'checked_at')}
        documents[key]=item
    if version_evidence:
        raise ValueError(f'Version evidence has no matching mirror: {", ".join(sorted(version_evidence))}')
    products=[audit_product(p,documents,texts) for p in data['products']]
    counts=Counter();categories=Counter(p['category'] for p in products)
    for p in products:counts.update(p['counts'])
    registry={c['id']:c.get('count') for c in data['categories']}
    report={'schema_version':1,'audited_at':as_of,'source_dataset_sha256':hashlib.sha256(raw).hexdigest(),
        'method':'offline-mirror-literal-audit; not semantic or freshness certification',
        'summary':{'products':len(products),'categories':len(categories),'pdfs':len(documents),
        'coverage_rows':sum(len(p.get('coverage',[])) for p in data['products']),
        'entry_statuses':dict(counts),'reused_quote_claims':sum(p['reused_quote_claims'] for p in products)},
        'category_counts':dict(categories),'category_metadata_counts':registry,
        'documents':list(documents.values()),'products':products}
    output=root/'public/data/evidence-audit.json';output.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
    print(json.dumps(report['summary'],ensure_ascii=False,indent=2));return report
if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--as-of',required=True);args=parser.parse_args()
    build(Path(__file__).resolve().parents[1],args.as_of)
