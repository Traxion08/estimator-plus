import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Autobahn Mahindra — Super Admin Dashboard',
  description: 'Accessories Estimator & CRM Admin Portal for Autobahn Mahindra',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-gray-950 text-gray-100 antialiased font-sans">
        {children}
      </body>
    </html>
  )
}
