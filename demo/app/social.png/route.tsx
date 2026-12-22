import { ImageResponse } from 'next/og';

export const dynamic = 'force-static';

export function GET() {
  return new ImageResponse(
    <div style={{ background: '#0d1917', color: '#9ff1ba', width: '100%', height: '100%',
      display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 76 }}>
      NextSearch Toolkit
    </div>,
    { width: 1200, height: 630 },
  );
}
