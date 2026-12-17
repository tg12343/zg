import { SellChatClient } from "./SellChatClient";

export const instant = false;

export default function SellOrderChatPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  return <SellChatClient params={params} />;
}
