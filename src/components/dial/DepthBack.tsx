import React from 'react';
import { ArrowLeft, Pencil } from 'lucide-react';

export function DepthBack({ onClick, label = 'Niveau précédent', disabled = false }: { onClick: () => void; label?: string; disabled?: boolean }) {
  return <button type="button" className="ud-depth-back" data-guide-action="back" onClick={onClick} disabled={disabled} aria-label={label} title={label}><ArrowLeft size={17} strokeWidth={1.7}/></button>;
}

export function DepthEdit({ onClick, label = 'Modifier', disabled = false }: { onClick: () => void; label?: string; disabled?: boolean }) {
  return <button type="button" className="ud-depth-edit" data-guide-action="edit" onClick={onClick} disabled={disabled} aria-label={label} title={label}><Pencil size={17} strokeWidth={1.7}/></button>;
}
