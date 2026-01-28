import React from 'react'
type DivProps = React.HTMLAttributes<HTMLDivElement>

export function Card({ className = '', ...props }: DivProps) {
  return <div className={`rounded-2xl shadow-sm border bg-white/70 ${className}`} {...props} />
}
export function CardContent({ className = '', ...props }: DivProps) {
  return <div className={className} {...props} />
}
