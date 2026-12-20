import { cn } from '@/lib/utils';

export const Card = ({ className, ...props }: React.ComponentProps<'section'>) => (
  <section className={cn('rounded-lg border border-line bg-paper p-5 sm:p-6', className)} {...props} />
);
