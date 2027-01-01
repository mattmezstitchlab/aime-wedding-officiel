import React from 'react';
import { ArrowLeft } from 'lucide-react';

export function DepthBack({ onClick, label = 'Niveau précédent', disabled = false }: { onClick: () => void; label?: string; disabled?: boolean }) {
  return <button type="button" className="ud-depth-back" onClick={onClick} disabled={disabled} aria-label={label} title={label}><ArrowLeft size={17} strokeWidth={1.7}/></button>;
}
