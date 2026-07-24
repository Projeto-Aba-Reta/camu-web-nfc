import { ImageResponse } from 'next/og';

/**
 * Imagem Open Graph padrão, usada quando o pet não tem foto cadastrada. Gerada
 * em vez de ser um arquivo estático para acompanhar os tokens da marca sem
 * exigir um asset binário no repositório.
 */
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export function GET() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#fdeee7',
          color: '#1c1917',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ fontSize: 96 }}>🐾</div>
        <div style={{ fontSize: 72, fontWeight: 800, color: '#e5622d' }}>
          Camu
        </div>
        <div style={{ fontSize: 34, marginTop: 12 }}>
          Perfil do pet na tag NFC
        </div>
      </div>
    ),
    size,
  );
}
