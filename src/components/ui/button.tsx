import React from 'react'
type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement>

export function Button({ className = '', ...props }: BtnProps) {
  return (
    <button
      className={`inline-flex items-center gap-2 rounded-xl px-3 py-1.5 text-sm border hover:bg-slate-50 ${className}`}
      {...props}
    />
  )
}
