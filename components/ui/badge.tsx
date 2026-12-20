import { cn } from '@/lib/utils';

export const Badge = ({ className, ...props }: React.ComponentProps<'span'>) => (
  <span className={cn('inline-block rounded-sm bg-sky px-2 py-1 text-sm leading-tight text-ink', className)} {...props} />
);
