import React from 'react';
import { OSDesktop } from '../components/OSDesktop';

export function DesktopPage() {
  return (
    <main className="bg-white">
      <OSDesktop embedded={false} />
    </main>
  );
}
