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
    value = re.sub(r'[\s\u00ad]+', '', unicodedata.normalize('NFKC', text or '')).lower()
    # Chubb P22/EN/0723 p.10: MuPDF reads the tab after a list label as
    # BEL. Keep both labels and never join digits across a control byte.
    if '\x07' in value:
        value = re.sub(r'(\(ii?\))\x07(?=the[a-z])', r'\1', value)
    return value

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

def vertical_tariff_status(words, quote):
    """Require one complete left-to-right printed row, never just a matching price."""
    cells = quote.split()
    if (len(cells) < 3 or not re.fullmatch(r'[0-9]{1,3}', cells[0])
            or not all(re.fullmatch(r'[0-9]+(?:,[0-9]{3})*(?:\.[0-9]{1,2})?', c) for c in cells[1:])):
        return 'not-found'
    hits = 0
    for x0, y0, x1, y1, label, *_ in words:
        if label != cells[0] or y1 <= y0 or x1 <= x0:
            continue
        row = sorted((w for w in words if abs((w[1]+w[3]-y0-y1)/2) <= (y1-y0)*0.2),
                     key=lambda w: w[0])
        if ([w[4] for w in row] == cells and row[0][0] == x0
                and all(w[0] < w[2] and w[1] < w[3] for w in row)
                and all(a[2] <= b[0] for a,b in zip(row, row[1:]))):
            hits += 1
    return 'visual-row-match' if hits == 1 else 'ambiguous' if hits else 'not-found'

def audit_product(product, documents, texts, tariff_words=None):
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
        elif doc.get('latest_version_status') == 'superseded-edition' and product.get('record_status') == 'active':
            raise ValueError(f"{product['id']}: active claim refers to retired mirror {base}")
        else:
            if page is None:
                match=re.search(r'(?:^|[&#])page=(\d+)',url.split('#',1)[-1] if '#' in url else '')
                page=int(match[1]) if match else None
            if not isinstance(page,int) or isinstance(page,bool) or page<1 or page>doc['pages']:status='invalid-or-missing-page'
            else:
                status=literal_status(texts[base][page-1],quote)
                if (status == 'not-found' and kind == 'citation' and tariff_words
                        and product['citations'][index].get('claim_field') in ('premium_notes','premium_range')
                        and (base,page) in tariff_words):
                    status=vertical_tariff_status(tariff_words[base,page],quote)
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
        if status not in ('matches-current-official-link', 'historical-product-withdrawn', 'superseded-edition',
                          'distributor-copy-checked-against-issuer'):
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
        # A distributor may host the schedule while the insurer publishes
        # the figures as HTML. Preserve both URLs, never imply file identity.
        if status == 'distributor-copy-checked-against-issuer' and (
            not https_url(document) or not https_url(source) or
            urlsplit(source).hostname == urlsplit(document).hostname
        ):
            raise ValueError(f'{mirror}: need both distributor PDF and separate issuer reference')
        if status == 'superseded-edition':
            # A new file edition does not mean the product was withdrawn.
            # Preserve the old bytes and trace each subsequent replacement.
            seen = {mirror}
            current = record
            while current.get('status') == 'superseded-edition':
                target = current.get('replaced_by')
                if not isinstance(target, str) or target in seen or not isinstance(evidence.get(target), dict):
                    raise ValueError(f'{mirror}: missing or cyclic replacement mirror')
                seen.add(target)
                current = evidence[target]
        urls = (source, document)
        required = document if status == 'matches-current-official-link' else source
        if not https_url(required) or any(value != '' and not https_url(value) for value in urls):
            raise ValueError(f'{mirror}: missing or malformed HTTPS version evidence')
    return evidence

def build(root,as_of):
    if date.fromisoformat(as_of).isoformat() != as_of:
        raise ValueError('Audit date must use YYYY-MM-DD')
    raw=(root/'public/data/insurance-data.json').read_bytes();data=json.loads(raw)
    documents={};texts={};tariff_words={}
    # Read layout only for actual numeric fee-table citations, not prose or scans.
    tariff_pages=defaultdict(set)
    for product in data['products']:
        for c in product.get('citations',[]):
            if (c.get('claim_field') in ('premium_notes','premium_range')
                    and re.fullmatch(r'\d{1,3}(?:\s+[\d,.]+){2,}', c.get('quote') or '')
                    and isinstance(c.get('page'),int)):
                tariff_pages[(c.get('url') or '').split('#')[0]].add(c['page'])
    version_evidence = pdf_version_evidence(root, as_of)
    for path in sorted((root/'public/docs/brochures').glob('*.pdf')):
        key='/'+str(path.relative_to(root/'public'))
        item={'path':key,'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'bytes':path.stat().st_size,'latest_version_status':'unverified'}
        try:
            with fitz.open(path) as pdf:
                item['pages']=len(pdf);item['pdf_metadata_date']=(pdf.metadata or {}).get('modDate','')
                texts[key]=[page.get_text() for page in pdf]
                item['text_pages']=sum(bool(normal(t)) for t in texts[key])
                for number in tariff_pages.get(key,()):
                    if 1 <= number <= len(pdf):
                        tariff_words[key,number]=pdf[number-1].get_text("words")
        except Exception as error:item['error']=type(error).__name__
        reviewed = version_evidence.pop(key, None)
        if reviewed:
            if item.get('error') or reviewed['sha256'] != item['sha256']:
                raise ValueError(f'{key}: refresh or remove version evidence for the changed mirror')
            item['latest_version_status'] = reviewed['status']
            item['version_evidence'] = {k: reviewed[k] for k in ('source_url', 'document_url', 'scope', 'checked_at')}
            if reviewed['status'] == 'superseded-edition':
                item['version_evidence']['replaced_by'] = reviewed['replaced_by']
        documents[key]=item
    if version_evidence:
        raise ValueError(f'Version evidence has no matching mirror: {", ".join(sorted(version_evidence))}')
    products=[audit_product(p,documents,texts,tariff_words) for p in data['products']]
    counts=Counter();categories=Counter(p['category'] for p in products)
    for p in products:counts.update(p['counts'])
    registry={c['id']:c.get('count') for c in data['categories']}
    report={'schema_version':1,'audited_at':as_of,'source_dataset_sha256':hashlib.sha256(raw).hexdigest(),
        'method':'offline-mirror-literal-audit plus exact visual tariff rows; not semantic or freshness certification',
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
