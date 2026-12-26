import { officialOnly } from "./pdf-delivery.ts";
/** Describe the host, not the truth, currency or authorship of its contents. */
export function sourceHostLabel(value: string): string {
  if (value.startsWith('/docs/brochures/')) return officialOnly ? '已收錄文件資料' : '本站文件鏡像';
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return '來源身份未核實';
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    if (host === 'gov.hk' || host.endsWith('.gov.hk')) return '香港政府網站';
    if (host === 'ia.org.hk') return '保險業監管局網站';
    const thirdParty = ['sunflowervip.com', 'nova-insure.com', 'navigator-insurance.com', 'insudoc.com', 'hkyingtak.com.hk', 'aonhappytails.com', 'consumer.org.hk', 'hkbn.net'];
    if (thirdParty.some(domain => host === domain || host.endsWith(`.${domain}`))) return '第三方發布／託管';
    const hosting = ['azurewebsites.net', 'blob.core.windows.net', 'amazonaws.com', 'sitecorecloud.io', 'cdn.prismic.io', 'zaticdn.com'];
    if (hosting.some(domain => host === domain || host.endsWith(`.${domain}`))) return '文件託管平台';
    return '來源網站／發布者';
  } catch { return '來源身份未核實'; }
}
