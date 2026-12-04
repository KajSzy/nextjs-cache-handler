import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Next.js Cache Components Examples",
  description:
    "Examples demonstrating Cache Components ('use cache') with the Redis cache handler",
};

const examples = [
  ["/examples/use-cache-component", "Component-level 'use cache'"],
  ["/examples/use-cache-function", "Function-level 'use cache' + cacheTag"],
  ["/examples/update-tag", "updateTag in a Server Action"],
  ["/examples/multiple-tags", "Multiple tags per entry"],
  ["/examples/nested", "Nested 'use cache'"],
  ["/examples/cache-key?id=1", "Arguments as cache key"],
  ["/examples/cache-life", "Custom cacheLife profile"],
  ["/examples/use-cache-remote", "'use cache: remote'"],
  ["/examples/large-payload", "Large and binary payloads"],
  ["/examples/paths/a", "revalidatePath and soft tags"],
  ["/examples/static-shell", "Static shell (prerendered)"],
] as const;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="antialiased">
        <div className="flex">
          <nav className="hidden lg:block w-64 shrink-0 border-r border-gray-200 dark:border-gray-800 p-4 space-y-1">
            <Link href="/" className="block font-bold mb-4">
              Cache Components
            </Link>
            {examples.map(([href, label]) => (
              <Link
                key={href}
                href={href}
                className="block px-3 py-2 text-sm rounded-md hover:bg-gray-50 dark:hover:bg-gray-900"
              >
                {label}
              </Link>
            ))}
          </nav>
          <div className="flex-1">{children}</div>
        </div>
      </body>
    </html>
  );
}
