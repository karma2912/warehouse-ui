import MessagePage from "../components/MessagePage";

export default function ForbiddenPage() {
  return (
    <MessagePage title="You don't have access to this page" testId="forbidden-page">
      Your role does not include this feature. Ask an administrator if you think it should.
    </MessagePage>
  );
}
