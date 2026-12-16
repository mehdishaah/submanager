import type { ReactNode } from 'react';
import { Card, EmptyState } from '@/components/ui';

/** حالت خالی/تنظیم‌نشده با امکان اکشن */
export function EmptyNotice({ icon, title, hint, action }: { icon: ReactNode; title: string; hint?: string; action?: ReactNode }) {
  return (
    <Card className="p-6">
      <EmptyState icon={icon} title={title} hint={hint} action={action} />
    </Card>
  );
}
