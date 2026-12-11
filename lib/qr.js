import 'server-only';
import { headers } from 'next/headers';
import QRCode from 'qrcode';

/** QR for the printed file: opens the Scan page on this app's own address with the Project Id. */
export async function qrFor(ref) {
  const h = await headers();
  const host = h.get('x-forwarded-host') || h.get('host');
  const proto = (h.get('x-forwarded-proto') || 'https').split(',')[0];
  return QRCode.toString(`${proto}://${host}/scan?ref=${encodeURIComponent(ref)}`, { type: 'svg', margin: 0, errorCorrectionLevel: 'M' });
}
