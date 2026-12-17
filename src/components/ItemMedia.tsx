import { useState } from 'react';
import { Coffee } from 'lucide-react';
import type { IllustrationType } from '../data/cafeData';

interface ItemMediaProps {
  imageUrl?: string;
  illustrationType?: IllustrationType;
  alt: string;
  title: string;
  className?: string;
}

function EditorialIllustration({ type, title }: { type?: IllustrationType; title: string }) {
  return (
    <div
      className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[var(--cafe-surface-soft)] text-[#B80C0C] cafe-theme-transition"
      aria-label={title}
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          backgroundImage:
            'radial-gradient(circle at 20% 25%, rgba(184,12,12,0.08), transparent 55%), radial-gradient(circle at 80% 75%, rgba(122,7,7,0.09), transparent 55%)',
        }}
      />
      {type === 'pour-over' && (
        <svg viewBox="0 0 240 180" className="relative h-4/5 w-4/5" fill="none" aria-hidden="true">
          <path d="M72 44H168L136 96H104L72 44Z" stroke="#B80C0C" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M90 100H150L160 144C160 150 155 154 148 154H92C85 154 80 150 80 144L90 100Z" stroke="#18181B" strokeWidth="2" />
          <path d="M153 114C167 114 172 134 157 138" stroke="#18181B" strokeWidth="2" strokeLinecap="round" />
          <path d="M120 96V122" stroke="#7A0707" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="3 4" />
          <ellipse cx="120" cy="136" rx="28" ry="8" fill="#7A0707" fillOpacity="0.22" />
          <path d="M108 30C108 24 114 22 114 16M132 30C132 24 138 22 138 16" stroke="#7A0707" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      )}
      {type === 'flat-white' && (
        <svg viewBox="0 0 240 180" className="relative h-4/5 w-4/5" fill="none" aria-hidden="true">
          <ellipse cx="120" cy="134" rx="64" ry="12" stroke="#18181B" strokeWidth="1.8" />
          <path d="M72 68H168L156 122C152 132 138 136 120 136C102 136 88 132 84 122L72 68Z" fill="#FAF9F7" stroke="#18181B" strokeWidth="2" />
          <path d="M166 78C182 78 184 106 160 110" stroke="#18181B" strokeWidth="2" strokeLinecap="round" />
          <ellipse cx="120" cy="68" rx="48" ry="11" fill="#7A0707" fillOpacity="0.18" stroke="#18181B" strokeWidth="1.8" />
          <path d="M120 62C112 66 112 72 120 74C128 72 128 66 120 62Z" fill="#B80C0C" fillOpacity="0.55" />
          <circle cx="96" cy="44" r="3" fill="#B80C0C" fillOpacity="0.45" />
          <circle cx="144" cy="42" r="2.5" fill="#7A0707" fillOpacity="0.55" />
        </svg>
      )}
      {type === 'hojicha' && (
        <svg viewBox="0 0 240 180" className="relative h-4/5 w-4/5" fill="none" aria-hidden="true">
          <path d="M74 64C74 58 166 58 166 64V118C166 136 146 146 120 146C94 146 74 136 74 118V64Z" fill="#FAF9F7" stroke="#18181B" strokeWidth="2" />
          <ellipse cx="120" cy="64" rx="46" ry="10" fill="#7A0707" fillOpacity="0.22" stroke="#18181B" strokeWidth="1.8" />
          <path d="M98 34C108 42 112 46 120 46C128 46 132 42 142 34" stroke="#B80C0C" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M120 24V46" stroke="#B80C0C" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M88 102C102 108 138 108 152 102" stroke="#7A0707" strokeWidth="1.6" strokeLinecap="round" strokeDasharray="4 4" />
        </svg>
      )}
      {type === 'tartlet' && (
        <svg viewBox="0 0 240 180" className="relative h-4/5 w-4/5" fill="none" aria-hidden="true">
          <ellipse cx="120" cy="126" rx="74" ry="16" stroke="#18181B" strokeWidth="1.8" />
          <path d="M68 92L78 122C84 128 156 128 162 122L172 92H68Z" fill="#FAF9F7" stroke="#7A0707" strokeWidth="2" strokeLinejoin="round" />
          <path d="M68 92C82 82 96 86 106 80C116 74 126 74 136 80C146 86 158 82 172 92" stroke="#7A0707" strokeWidth="2" strokeLinecap="round" />
          <circle cx="106" cy="84" r="10" fill="#B80C0C" fillOpacity="0.2" stroke="#B80C0C" strokeWidth="1.6" />
          <circle cx="132" cy="82" r="11" fill="#7A0707" fillOpacity="0.25" stroke="#7A0707" strokeWidth="1.6" />
          <circle cx="120" cy="70" r="8" fill="#B80C0C" fillOpacity="0.28" stroke="#B80C0C" strokeWidth="1.6" />
        </svg>
      )}
      {type === 'focaccia' && (
        <svg viewBox="0 0 240 180" className="relative h-4/5 w-4/5" fill="none" aria-hidden="true">
          <ellipse cx="120" cy="126" rx="78" ry="18" stroke="#18181B" strokeWidth="1.8" />
          <rect x="64" y="82" width="112" height="36" rx="14" fill="#FAF9F7" stroke="#7A0707" strokeWidth="2" />
          <path d="M74 98H166" stroke="#B80C0C" strokeWidth="2.4" strokeLinecap="round" strokeOpacity="0.6" />
          <circle cx="96" cy="76" r="10" fill="#FAF9F7" stroke="#18181B" strokeWidth="1.6" />
          <circle cx="132" cy="74" r="11" fill="#FAF9F7" stroke="#18181B" strokeWidth="1.6" />
          <path d="M114 68C118 60 128 58 134 62" stroke="#B80C0C" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      )}
      {!type && <Coffee className="h-10 w-10 text-[#B80C0C]/50" />}
    </div>
  );
}

export function ItemMedia({
  imageUrl,
  illustrationType,
  alt,
  title,
  className = '',
}: ItemMediaProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (imageUrl && !imgFailed) {
    return (
      <img
        src={imageUrl}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`h-full w-full object-cover ${className}`}
      />
    );
  }

  return <EditorialIllustration type={illustrationType} title={title} />;
}
