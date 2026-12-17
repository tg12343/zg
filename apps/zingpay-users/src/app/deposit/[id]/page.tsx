import { DepositChatClient } from "./DepositChatClient";

export const instant = false;

export default function UserDepositChatPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return <DepositChatClient params={params} />;
}
