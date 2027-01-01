import React from 'react';
import { UserRound } from 'lucide-react';
import './profile-avatar.css';

/** Identité locale : aucun portrait inventé, aucun service d'avatars distant. */
export function ProfileAvatar({ name = '', className = '' }: { name?: string; className?: string }) {
  const clean = name.trim();
  const letters = clean.split(/[\s._-]+/u).filter(Boolean).slice(0, 2).map(part => Array.from(part)[0]?.toLocaleUpperCase('fr')).join('');
  const tone = Array.from(clean.toLocaleLowerCase('fr')).reduce((n, c) => (n + (c.codePointAt(0) || 0)) % 3, 0);
  return <span className={`aime-profile-avatar ${className}`} data-tone={tone} aria-hidden="true">{letters || <UserRound size="52%" strokeWidth={1.6}/>}</span>;
}
