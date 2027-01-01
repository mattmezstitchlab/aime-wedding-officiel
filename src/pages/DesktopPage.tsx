import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { OSDesktop } from '../components/OSDesktop';

export function DesktopPage() {
  const {search} = useLocation();
  const params = new URLSearchParams(search);
  if (!params.has('app') && params.get('classic') !== '1') {
    params.set('surface','overview');
    return <Navigate replace to={'/cadran?' + params.toString()} />;
  }
  return (
    <main className="bg-white">
      <OSDesktop embedded={false} />
    </main>
  );
}
