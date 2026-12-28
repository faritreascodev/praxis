import { lazy, Suspense } from "react";
const Markdown = lazy(() => import("react-markdown"));
export function NoteBody({ body }: { body: string }) {
  return (
    <div className="prose">
      <Suspense fallback={<p>{body}</p>}>
        <Markdown
          skipHtml
          disallowedElements={["img"]}
          components={{
            a: ({ href, children }) =>
              href && /^https?:\/\//i.test(href) ? (
                <a href={href} rel="noreferrer noopener" target="_blank">
                  {children}
                </a>
              ) : (
                <span>{children}</span>
              ),
          }}
        >
          {body}
        </Markdown>
      </Suspense>
    </div>
  );
}
