import { ImageResponse } from 'next/og';

export const alt = 'ATTIZ® — Trending Premium Streetwear & Gen Z Fashion';
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#FAF8F5',
          padding: '56px 64px',
          border: '12px solid #111111',
          fontFamily: 'sans-serif',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '14px',
              backgroundColor: '#111111',
              color: '#FFCB05',
              padding: '10px 24px',
              fontSize: 22,
              fontWeight: 800,
              letterSpacing: '0.18em',
              textTransform: 'uppercase',
            }}
          >
            ATTIZ® OFFICIAL
          </div>
          <div
            style={{
              display: 'flex',
              backgroundColor: '#E63B2E',
              color: '#FFFFFF',
              padding: '10px 22px',
              fontSize: 18,
              fontWeight: 800,
              letterSpacing: '0.12em',
              textTransform: 'uppercase',
            }}
          >
            FREE PAN-INDIA SHIPPING
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div
            style={{
              fontSize: 84,
              fontWeight: 900,
              lineHeight: 0.95,
              letterSpacing: '-0.02em',
              color: '#111111',
              textTransform: 'uppercase',
            }}
          >
            WEAR YOUR ATTITUDE.
          </div>
          <div
            style={{
              fontSize: 28,
              fontWeight: 600,
              color: '#333333',
              maxWidth: '940px',
              lineHeight: 1.35,
            }}
          >
            Heavy-GSM Oversized Tees, Hoodies, Sweatshirts &amp; Elevated Gen Z Streetwear Crafted in India.
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderTop: '3px solid #111111',
            paddingTop: '24px',
            fontSize: 20,
            fontWeight: 700,
            color: '#111111',
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
          }}
        >
          <span>WWW.ATTIZ.IN</span>
          <span style={{ color: '#E63B2E' }}>HEAVY GSM COTTON · EXPRESS CHECKOUT</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
