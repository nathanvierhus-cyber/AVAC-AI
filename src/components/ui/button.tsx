import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const button = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-primary text-primary-foreground hover:bg-indigo-500",
        secondary: "border border-border bg-secondary text-foreground hover:bg-zinc-800",
        ghost: "text-muted-foreground hover:bg-zinc-800/70 hover:text-foreground",
        danger: "border border-red-500/30 bg-red-500/10 text-red-300 hover:bg-red-500/20",
        success: "bg-accent text-accent-foreground hover:bg-emerald-400",
      },
      size: { sm: "h-8 px-3", md: "h-10 px-4", lg: "h-12 px-6 text-base", icon: "size-9" },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof button>;

export function Button({ className, variant, size, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={cn(button({ variant, size }), className)} {...props} />;
}

export const buttonClass = (o?: VariantProps<typeof button>, extra?: string) => cn(button(o), extra);
