// Everything the guest app tells Google Analytics, one line per step.
// Only dishes, prices and fixed words go out: never a name, an email address, a phone
// number, a note, a booking id or anything else a guest typed.

type Dish = {
  item_id: string;
  name: string;
  category: string;
  final_price: number;
  qty?: number;
  quantity?: number;
};

declare global {
  interface Window {
    gtag?: (command: "event", name: string, details: object) => void;
  }
}

// An order must never fail because of its tracking.
const send = (name: string, details: () => object = () => ({})) => {
  try {
    window.gtag?.("event", name, details());
  } catch (error) {
    console.log("Not tracked:", name, error);
  }
};

const line = (dish: Dish, quantity = dish.qty ?? dish.quantity ?? 1, list?: string) => ({
  item_id: dish.item_id,
  item_name: dish.name,
  item_category: dish.category,
  item_list_name: list,
  price: dish.final_price,
  quantity,
});

const oneDish = (dish: Dish, list: string, quantity: number) => ({
  currency: "INR",
  value: dish.final_price * quantity,
  items: [line(dish, quantity, list)],
});

// `toPay` is the amount on the guest's screen: with GST, after the offer.
const wholeOrder = (dishes: Dish[], toPay: number, offer: string) => ({
  currency: "INR",
  value: toPay,
  coupon: offer || undefined,
  items: dishes.map((dish) => line(dish)),
});

// The names are Google's own wherever it has one, because its sales reports read only those.
// `list` is where the guest saw the dish, for example "Menu", "Cart" or "Order again".
export const track = {
  menuShown: (dishes: Dish[], list: string) =>
    send("view_item", () => ({ items: dishes.map((dish) => line(dish, 1, list)) })),
  menuClosed: (reason: string) => send("menu_closed", () => ({ reason })),
  dishAdded: (dish: Dish, list: string, quantity = 1) => send("add_to_cart", () => oneDish(dish, list, quantity)),
  dishRemoved: (dish: Dish, list: string, quantity = 1) =>
    send("remove_from_cart", () => oneDish(dish, list, quantity)),
  cartShown: (dishes: Dish[], toPay: number, offer: string) =>
    send("view_cart", () => wholeOrder(dishes, toPay, offer)),

  offerApplied: (offer: string) => send("offer_applied", () => ({ offer })),
  offerRemoved: (offer: string) => send("offer_removed", () => ({ offer })),
  // Amounts are left out, so that the same reason counts as one.
  offerRefused: (offer: string, reason: string) =>
    send("offer_refused", () => ({ offer, reason: reason.replace(/\d+/g, "…") })),

  placeOrderPressed: (dishes: Dish[], toPay: number, offer: string) =>
    send("begin_checkout", () => wholeOrder(dishes, toPay, offer)),
  signInShown: () => send("sign_in_shown"),
  signedIn: (method: string) => send("login", () => ({ method })),
  signInFailed: (reason: string) => send("sign_in_failed", () => ({ reason })),
  // Only after the server has said yes. The order number keeps Google from counting it twice.
  orderPlaced: (orderId: string | number, dishes: Dish[], toPay: number, offer: string) =>
    send("purchase", () => ({ transaction_id: String(orderId), ...wholeOrder(dishes, toPay, offer) })),
  orderRefused: (reason: string) => send("order_refused", () => ({ reason })),
  orderNotAvailable: (dishes: { name: string }[]) =>
    send("order_refused", () => ({ reason: `Not available now: ${dishes.map((dish) => dish.name).join(", ")}` })),

  // What guests ask the front desk for. Only the service's own name goes out, never what a guest chose or wrote.
  // One that costs something is a purchase as well.
  serviceOpened: (service: string) => send("select_content", () => ({ content_type: "service", content_id: service })),
  requestSent: (service: string) => send("request_sent", () => ({ content_type: "service", content_id: service })),
  requestRefused: (service: string, reason: string) =>
    send("request_refused", () => ({ content_type: "service", content_id: service, reason })),

  // How far guests get with the check-in, and what stops them.
  checkInStep: (step: "room" | "name" | "photo") => send(`check_in_${step}`),
  checkInFailed: (reason: string) => send("check_in_failed", () => ({ reason })),
  checkedIn: () => send("check_in"),
  arrived: () => send("check_in_arrived"), // checked in on the way, which was counted then

  // The same at the buffet. `meal` is "dinner", for example.
  mealMarked: (meal: string) => send("meal_marked", () => ({ meal })),
  mealAsked: (meal: string) => send("meal_asked", () => ({ meal })), // not on the list, so the front desk was asked
  mealFailed: (reason: string) => send("meal_failed", () => ({ reason })),

  videoStarted: (title: string) => send("video_start", () => ({ video_title: title })),
  tapped: (type: string, name: string) => send("select_content", () => ({ content_type: type, content_id: name })),
};
