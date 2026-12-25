import React from 'react';

export default function TopologyFallback() {
  return (
    <div
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden bg-[#050506]"
      aria-hidden="true"
    >
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 65% 24% at 62% 38%, rgba(74, 60, 46, 0.24) 0%, rgba(110, 56, 17, 0.08) 46%, transparent 72%), radial-gradient(circle at 75% 46%, rgba(245, 201, 130, 0.08) 0%, transparent 40%)',
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          background: 'radial-gradient(circle at 72% 50%, transparent 25%, #050506 90%)',
        }}
      />
    </div>
  );
}
