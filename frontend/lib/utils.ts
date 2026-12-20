import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatINR(amountLakhs: number): string {
  return `₹${amountLakhs.toFixed(2)} Lakhs`;
}
