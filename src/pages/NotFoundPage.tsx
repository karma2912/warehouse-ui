import MessagePage from "../components/MessagePage";

export default function NotFoundPage() {
  return (
    <MessagePage title="Page not found" testId="not-found-page">
      There is no page at this address.
    </MessagePage>
  );
}
