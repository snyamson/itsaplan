// A message's own page, sealed off: no scripts, and not the app's origin.
export default function MailFrame({
  title,
  document,
  className = 'h-[55vh]',
}: {
  title: string;
  document: string;
  className?: string;
}) {
  return (
    <iframe
      title={title}
      sandbox="allow-popups allow-popups-to-escape-sandbox"
      referrerPolicy="no-referrer"
      srcDoc={document}
      className={`w-full resize-y rounded-md border bg-white ${className}`}
    />
  );
}
