"""Render saved policy registers as concise, human-readable Markdown."""

from urllib.parse import quote, urlsplit

STATES = {"corrected-duplicate-with-disclosures": "已更正，舊分類封存", "pending": "待覆核", "changed-since-review": "資料已改，須重核",
          "reviewed-with-disclosures": "已覆核，見限制", "registry-reviewed-with-disclosures": "名冊已覆核，見限制",
          "unidentified-with-disclosures": "產品身份待核", "withdrawn-with-disclosures": "已停售，見限制",
          "external-text-with-disclosures": "僅外部文字，見限制", "service-only-with-disclosures": "已核對保單服務；新投保狀態未核實"}
ROLES = {"policy": "條款", "brochure": "小冊子", "premium": "保費表",
         "promotion": "優惠條款", "calculator": "即時試算", "other": "其他文件", "web": "網頁"}
SOURCE_STATES = {"matches-current-official-link": "核對時與官網相符", "external": "外部來源",
                 "official-comparison-only": "官網交叉核對，非站內鏡本",
                 "superseded-edition": "舊版，已有新版", "missing": "缺鏡本", "unresolved": "待核實", "historical-product-withdrawn": "歷史版本",
                 "distributor-copy-checked-against-issuer": "中介副本，指定內容已與承保人資料對照"}


def label(mapping, value):
    return mapping.get(value, _text(value))


def _text(value, fallback="未列明"):
    if value is None or value == "":
        return fallback
    if isinstance(value, (list, tuple)):
        return "、".join(_text(v) for v in value) if value else fallback
    if isinstance(value, dict):
        return "；".join(f"{_text(k)}：{_text(v)}" for k, v in value.items()) if value else fallback
    return str(value).replace("\r", " ").replace("\n", " ").replace("|", "\\|")


def _link(label, url):
    if not isinstance(url, str) or urlsplit(url).scheme not in ("http", "https"):
        return _text(label)
    # Encode Markdown delimiters without changing existing URL escapes.
    safe_url = quote(url, safe=":/?&=%#@+;,~!$*'[]-._")
    return f"[{_text(label)}]({safe_url})"


def _compact(values, count=4):
    if not isinstance(values, (list, tuple)):
        return _text(values, "—")
    if not values:
        return "—"
    displayed = "、".join(_text(v) for v in values[:count])
    return displayed + (f" 等 {len(values)} 項，詳見 JSON" if len(values) > count else "")


def _entries(value):
    if value is None or value == "" or value == []:
        return []
    return value if isinstance(value, list) else [value]


def _editions(product, role):
    # Historical editions collected only to explain a discrepancy must stay
    # discoverable below, not appear to be terms or tariffs used on the site.
    return [d for d in product.get("documents", []) if d.get("role") == role
            and d.get("source_status") != "official-comparison-only"]


def _supplement_targets(doc):
    certs = doc.get("supplement_for", [])
    return [certs] if isinstance(certs, str) else certs


def _effective_label(doc):
    return "保單生效日" if doc.get("effective_basis") == "policy-inception" else doc.get("effective_date")


def _date_summary(product, role):
    """Do not let an undated edition or a rate inherit a different document's date."""
    docs = [d for d in _editions(product, role) if not d.get("supplement_for")]
    dates = [d.get("plan_effective_date") if d.get("cert") and role == "policy"
             else d.get("effective_date") for d in docs]
    known = sorted(set(filter(None, dates)))
    if dates and None in dates:
        known.append("部分未列明" if known else "未列明")
    if role == "premium":
        for day in sorted({d["embedded_premium_date"] for d in _editions(product, "brochure")
                           if d.get("embedded_premium_date")}):
            known.append("冊內參考表：" + day)
    if role == "policy":
        for day in sorted({d["effective_date"] for d in docs if d.get("cert") and d.get("effective_date")
                           and d["effective_date"] != d.get("plan_effective_date")}):
            known.append("條款適用：" + day)
        supplements = product.get("supplements", product.get("documents", []))
        dates = {_effective_label(s) for s in supplements
                 if s.get("supplement_for") and not s.get("supplement_sections")}
        dates.update(section["effective_date"] for s in supplements for section in s.get("supplement_sections", []))
        for day in sorted(dates):
            known.append("補充文件：" + day)
        # An update applying to contracts already in force can post-date the
        # linked wording. Keep its own date and link; never re-date the PDF.
        for doc in _editions(product, "web"):
            if doc.get("effective_date"):
                known.append(_link("官網更新生效：" + doc["effective_date"], doc.get("official_url")))
    return "<br>".join(known) or "—"


def _cert_group(product, code):
    docs = product.get("documents", [])
    return {"documents": [d for d in docs if (d.get("cert") or "").split("-")[0] == code],
            "supplements": [d for d in docs if any(
                c.split("-")[0] == code for c in _supplement_targets(d))]}


def _edition_hint(product):
    """Keep the edition visible even when the issuer gives no effective date."""
    hints = []
    for role in ("policy", "brochure"):
        docs = [d for d in _editions(product, role) if not d.get("cert")]
        versions = list(dict.fromkeys(d["version"] for d in docs if isinstance(d.get("version"), str) and d["version"]))
        if versions:
            hints.append("<br>" + ROLES[role] + "版本：" + _compact(versions, 2))
    return "".join(hints)


def _status(stamp):
    labels = {"active": "名冊在列", "renewal-only": "只供續保", "withdrawn": "原提供者已終止註冊"}
    kinds = stamp.get("level_statuses") or [stamp.get("registry_status")]
    names = [label(labels, status) for status in kinds if status]
    return ("按級別：" if len(names) > 1 else "") + "／".join(names)


def render_company(company, slug):
    """Render one company; JSON and Markdown are siblings in policies/."""
    company_name = _text(company.get("insurer_zh") or company.get("insurer") or slug)
    products = company.get("products") or []
    safe_slug = quote(str(slug), safe="-._~")
    lines = [f"# {company_name}｜保單維護", "", f"產品：{len(products)} 項 · [完整資料（JSON）]({safe_slug}.json) · [公司索引](README.md)",
             "", "查閱日期是資料核對日，不等同保障或保費生效日；最終適用版本仍須核對正式保單、續保通知及批單。", ""]
    if not products:
        lines.extend(["暫無產品資料。", ""])
    else:
        lines.extend(["## 一眼查版本", "",
                      "按產品名查看版本、適用範圍和出處。「—」表示未單列這類文件，並非不保或免費。"
                      "同一產品多個日期分屬不同版本或級別，不能一律套用最遲日期。", "",
                      "| 產品／認可編號 | 條款或認可版本生效 | 費率生效 | 覆核日 | 狀態 |",
                      "| --- | --- | --- | --- | --- |"])
        for product in products:
            anchor = quote(str(product["id"]), safe="-._~")
            title = _text(product.get("name") or product["id"])
            codes = sorted(product.get("certifications") or {})
            # One catalogue page can describe dozens of separately dated plans.
            # Do not present a pooled date shared with another plan or endorsement.
            if codes and product.get("category") in ("medical", "medical-registry"):
                for code in codes:
                    stamp = product["certifications"][code]
                    group = _cert_group(product, code)
                    plan_name = _text(stamp.get("plan_name") or product.get("name") or product["id"])
                    lines.append(f"| [{code} · {plan_name}](#policy-{anchor}) | {_date_summary(group, 'policy')} | "
                                 f"{_date_summary(group, 'premium')} | {_text(stamp.get('checked_at'), '—')} | "
                                 f"{_status(stamp)}<br>{label(STATES, stamp.get('review_state'))} |")
                continue
            suffix = "<br>" + " · ".join(codes) if codes else ""
            lines.append(f"| [{title}](#policy-{anchor}){suffix}{_edition_hint(product)} | {_date_summary(product, 'policy')} | "
                         f"{_date_summary(product, 'premium')} | {_text(product.get('checked_at'), '—')} | "
                         f"{label(STATES, product.get('review_state'))} |")
        lines.append("")
    for product in products:
        pid = _text(product.get("id"))
        anchor = quote(str(product["id"]), safe="-._~")
        lines.extend([f'<a id="policy-{anchor}"></a>', "",
                      f"## {_text(product.get('name') or product.get('id'))}", "",
                      f"- 產品 ID：`{pid}` · 類別：{_text(product.get('category'))}",
                      f"- 狀態：{_text(product.get('status'))} · {label(STATES, product.get('review_state'))} · 覆核日：{_text(product.get('checked_at'))}",
                      f"- 產品版本：{_text(product.get('version'))}"])
        if product.get("canonical_product_id"):
            current = quote(product["canonical_product_id"], safe="-._~")
            lines.append(f"- 舊分類，並非獨立保單。請一併查閱[正確分類](#policy-{current})。")
        urls = [u for u in (product.get("official_urls") or []) if isinstance(u, str)]
        if urls:
            lines.append("- 官方產品頁：" + "、".join(_link(f"來源 {i + 1}", u) for i, u in enumerate(urls)))
        for example in product.get("premium_examples", []):
            lines.append(f"- {_link(example['field'], example['source'])} · {example['checked_at']} · "
                         f"{_text(example['scenario'])}（{example['rows']} 行；假設詳見 JSON）")
        for title, key in (("本次變更", "changes"), ("限制及待確認", "limits")):
            items = _entries(product.get(key))
            if items:
                lines.extend(["", f"**{title}**", ""])
                lines.extend(f"- {_text(item)}" for item in items)
        documents = product.get("documents") or []
        certs = product.get("certifications") or {}
        if certs and product.get("category") != "medical-registry":
            lines.extend(["", "**逐組認可計劃**（同一編號的文件或費率也可能更新）", "",
                          "| 編號 | 級別數 | 認可版本生效 | 費率生效 | 名冊覆核 | 限制及差異 |",
                          "| --- | --- | --- | --- | --- | --- |"])
            for code, stamp in sorted(certs.items()):
                item = _cert_group(product, code)
                counts = len({d["cert"] for d in item["documents"]})
                limits = "<br>".join(map(_text, _entries(stamp.get("limits")))) or "—"
                if stamp.get("issuer_page"):
                    limits = _link("公司產品頁", stamp["issuer_page"]) + ("<br>" + limits if limits != "—" else "")
                lines.append(f"| {_text(code)} | {counts} | {_date_summary(item, 'policy')} | "
                             f"{_date_summary(item, 'premium')} | {_text(stamp.get('checked_at'), '—')}<br>"
                             f"{label(STATES, stamp.get('review_state'))} | {limits} |")
        if documents:
            lines.extend(["", "**文件及來源**", "", "| 類型／認可編號 | 官方文件／來源 | 版本及生效日期 | 查閱／來源狀態 | 涉及欄位及頁數 |",
                          "| --- | --- | --- | --- | --- |"])
            for d in documents:
                kind = label(ROLES, d.get("role"))
                cert = _text(d.get("cert") or "、".join(_supplement_targets(d)), "—")
                if d.get("supplement_for"):
                    kind += "（補充文件）"
                official, origin = d.get("official_url"), d.get("source_url")
                # The document URL may be an intermediary's copy: only the
                # separate issuer page is first-party evidence in that case.
                intermediary = d.get("source_status") == "distributor-copy-checked-against-issuer"
                # A listed link alone is not evidence of a first-party or verified copy.
                title = "中介託管副本" if intermediary else (
                    "官方文件" if d.get("source_status") == "matches-current-official-link" else "外部來源")
                links = [_link(title, official)] if official else []
                if origin and origin != official:
                    links.append(_link("承保人對照頁" if intermediary else "來源頁", origin))
                if not links:
                    links = ["未提供連結"]
                dates = [] if d.get("cert") and d.get("version") == d["cert"] else [f"文件版本：{_text(d.get('version'))}"]
                if d.get("role") == "premium":
                    dates.append(f"保費生效：{_text(d.get('effective_date'))}")
                elif d.get("supplement_sections"):
                    for section in d["supplement_sections"]:
                        dates.append(f"{_text(section['label'])}（第{section['page']}頁）：{section['effective_date']}")
                elif not d.get("plan_effective_date"):
                    dates.append(f"文件生效：{_text(_effective_label(d))}")
                if d.get("embedded_premium_date"):
                    dates.append(f"冊內參考費表生效：{_text(d['embedded_premium_date'])}")
                if d.get("plan_effective_date"):
                    dates.append(f"認可版本生效：{_text(d['plan_effective_date'])}")
                    if d.get("role") == "policy" and d.get("effective_date"):
                        dates.append(f"條款適用：{_text(d['effective_date'])}")
                checks = f"查閱：{_text(d.get('checked_at'))}<br>{label(SOURCE_STATES, d.get('source_status'))}"
                refs = f"欄位：{_compact(d.get('fields'))}<br>頁：{_compact(d.get('pages'))}"
                if d.get("level"):
                    cert += "<br>" + _text(d["level"])
                if d.get("period"):
                    kind += "（" + ("月繳" if d["period"] == "monthly" else "年繳為主") + "）"
                if d.get("note") and not d.get("cert"):
                    dates.append(_text(d["note"]))
                lines.append(f"| {kind}<br>{cert} | {'<br>'.join(links)} | {'<br>'.join(dates)} | {checks} | {refs} |")
            lines.extend(["", f"完整欄位、本機路徑及 SHA-256 請查看[本公司 JSON]({safe_slug}.json) · [返回一覽](#一眼查版本)"])
        else:
            lines.extend(["", "尚未列出文件來源；不可視為已核實。"])
        lines.append("")
    return "\n".join(lines).rstrip() + "\n"


def render_index(companies):
    """Render the sibling README index, ordered by company slug."""
    lines = ["# 保險公司｜保單維護索引", "", "按公司查看產品、來源和覆核狀態；查閱日期不等於文件生效日期。",
             "", "[維護指南](../policy-register.md) · [離線比較工具](../policy-diff.md)", "",
             "「已覆核」包括停售、待辨識及只可核對外部文字的紀錄，不代表可供投保或每份文件均有日期。名冊獨立項目不重複計入主目錄。", "",
             "| 公司 | 主目錄已覆核／總數 | 獨立名冊已覆核／總數 | 最近覆核 | 文件 |", "| --- | ---: | ---: | --- | --- |"]
    for slug, company in sorted(companies.items(), key=lambda entry: entry[0].casefold()):
        safe_slug = quote(str(slug), safe="-._~")
        name = _text(company.get("insurer_zh") or company.get("insurer") or slug)
        products = company.get("products") or []
        def count(standalone):
            rows = [p for p in products if (p.get("category") == "medical-registry") == standalone]
            return f"{sum(bool(p.get('checked_at')) for p in rows)} / {len(rows)}" if rows else "—"
        last = max((s.get("checked_at") or "" for p in products
                    for s in (p, *(p.get("certifications") or {}).values())), default="")
        lines.append(f"| [{name}]({safe_slug}.md) | {count(False)} | {count(True)} | {last or '—'} | [JSON]({safe_slug}.json) |")
    if not companies:
        lines.append("| 暫無資料 | 0 | — | — | — |")
    return "\n".join(lines) + "\n"
