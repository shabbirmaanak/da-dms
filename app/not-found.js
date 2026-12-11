import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="panel stack" style={{ maxWidth: 560 }}>
      <h2>Not found</h2>
      <p>This file or page doesn't exist, or its address is wrong.</p>
      <p><Link href="/">Back to the inbox</Link></p>
    </div>
  );
}
