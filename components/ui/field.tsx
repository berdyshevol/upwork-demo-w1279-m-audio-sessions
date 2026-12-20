import { cn } from '@/lib/utils';

// text-base keeps iOS from zooming the page when a field takes focus.
export const control =
  'w-full rounded-md border border-[#8595a8] bg-white px-3 py-2.5 text-base text-ink placeholder:text-[#66748a] focus-visible:border-ink';

export const Label = ({ className, ...props }: React.ComponentProps<'label'>) => (
  <label className={cn('mb-1.5 block text-sm font-semibold', className)} {...props} />
);
export const Input = ({ className, ...props }: React.ComponentProps<'input'>) => (
  <input className={cn(control, className)} {...props} />
);
export const Textarea = ({ className, ...props }: React.ComponentProps<'textarea'>) => (
  <textarea rows={2} className={cn(control, 'resize-y', className)} {...props} />
);
export const Select = ({ className, ...props }: React.ComponentProps<'select'>) => (
  <select className={cn(control, 'h-12', className)} {...props} />
);
