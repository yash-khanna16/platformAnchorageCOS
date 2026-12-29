import type { Order } from "@/lib/ordering";

export const stepNames = (order: Order) => (order.kind === "essentials" ? ["Placed", "Confirmed", "Done"] : ["Placed", "Being made", "Delivered"]);
export const stepOf = (order: Order) => (order.status === "Delivered" ? 2 : order.status === "Placed" ? 0 : 1);
export const stepName = (order: Order) => stepNames(order)[stepOf(order)];
