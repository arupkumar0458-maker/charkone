import { Wifi, WifiOff } from "lucide-react";
import { CLOUD, useCloudStatus } from "@/services/supabase/client";
import { cn } from "@/utils/cn";

/** Actual Supabase realtime state — never fakes "Connected". Shared by staff module headers. */
export default function ConnectionPill() {
  const { realtime } = useCloudStatus();

  if (!CLOUD) {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full bg-saffron-100 px-3 py-1.5 text-xs font-bold text-chai-700"
        title="Running on this device only. Connect Supabase for live updates."
        aria-label="Connection: local mode"
      >
        <Wifi className="h-3.5 w-3.5" aria-hidden /> Local mode
      </span>
    );
  }

  if (realtime === "connected") {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full bg-[#E4F7E9] px-3 py-1.5 text-xs font-bold text-[#168447]"
        title="Live — ready orders and customer requests appear automatically."
        aria-label="Realtime connection: connected"
      >
        <Wifi className="h-3.5 w-3.5" aria-hidden /> Connected
      </span>
    );
  }

  if (realtime === "connecting") {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF0D9] px-3 py-1.5 text-xs font-bold text-[#C66A00]"
        title="Connection interrupted. Updates resume automatically when it returns."
        aria-label="Realtime connection: reconnecting"
      >
        <Wifi className="h-3.5 w-3.5" aria-hidden /> Reconnecting
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full bg-[#FCE8E8] px-3 py-1.5 text-xs font-bold text-[#B42318]",
      )}
      title="Live connection is down. Check the internet connection."
      aria-label="Realtime connection: offline"
    >
      <WifiOff className="h-3.5 w-3.5" aria-hidden /> Offline
    </span>
  );
}
