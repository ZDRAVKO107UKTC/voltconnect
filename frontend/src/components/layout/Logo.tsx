import { Link } from 'react-router-dom';
import { VoltLogo } from '@/components/brand/VoltMark';

export function Logo({ to = '/', compact = false }: { to?: string; compact?: boolean }) {
  return (
    <Link to={to} className="flex items-center rounded-md" aria-label="VoltConnect">
      <VoltLogo compact={compact} className={compact ? undefined : '[&>span:last-child]:hidden min-[400px]:[&>span:last-child]:inline'} />
    </Link>
  );
}
