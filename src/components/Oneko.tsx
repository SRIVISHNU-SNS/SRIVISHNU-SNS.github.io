import { useEffect } from 'react';
import { mountOneko } from '../lib/oneko';

export function Oneko({
  enabled,
  persistPosition,
}: {
  enabled: boolean;
  persistPosition: boolean;
}) {
  useEffect(() => {
    if (!enabled) return;
    return mountOneko({ gifUrl: '/oneko.gif', persistPosition });
  }, [enabled, persistPosition]);

  return null;
}
