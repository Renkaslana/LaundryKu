import { FakeGateway } from "./fake";
import { FonnteGateway } from "./fonnte";
import type { WhatsAppGateway } from "./gateway";

export { GatewayError, type LinkType, type WhatsAppGateway } from "./gateway";

let gateway: WhatsAppGateway | undefined;

export function getGateway(): WhatsAppGateway {
  if (gateway) return gateway;
  if (process.env.WHATSAPP_GATEWAY === "fake") {
    if (process.env.NODE_ENV === "production") {
      throw new Error("WHATSAPP_GATEWAY=fake tidak boleh dipakai di produksi");
    }
    return (gateway = new FakeGateway());
  }
  return (gateway = new FonnteGateway());
}

/** Khusus test. */
export function setGateway(next: WhatsAppGateway) {
  gateway = next;
}
