export default function NotFoundPage() {
  return (
    <iframe
      title="404 · ZOJ"
      src="/_zoj/errors/404"
      referrerPolicy="no-referrer"
      style={{
        position: 'fixed',
        inset: 0,
        width: '100%',
        height: '100%',
        border: 0,
        zIndex: 2147483647,
      }}
    />
  );
}
