import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const variants = cva(
  'inline-flex min-h-11 items-center justify-center rounded-md px-4 text-sm font-semibold whitespace-nowrap transition-colors disabled:opacity-50',
  {
    variants: {
      variant: {
        default: 'bg-ink text-white hover:bg-dawn-2',
        sun: 'bg-sun text-ink hover:bg-[#ffc95e]',
        outline: 'border border-line bg-paper text-ink hover:border-ink',
        link: 'px-0 text-ink underline decoration-line decoration-2 underline-offset-4 hover:decoration-ink',
      },
    },
    defaultVariants: { variant: 'default' },
  },
);

export function Button({ className, variant, type = 'button', ...props }: React.ComponentProps<'button'> & VariantProps<typeof variants>) {
  return <button type={type} className={cn(variants({ variant }), className)} {...props} />;
}
