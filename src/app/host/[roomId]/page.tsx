import { RoomLobby } from "@/components/room-lobby";

export default async function HostPage({ params }: { params: Promise<{ roomId: string }> }) {
  const { roomId } = await params;
  return <RoomLobby roomId={roomId} role="sensei" />;
}
